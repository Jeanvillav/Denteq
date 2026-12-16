import { submitBooking } from '../src/app/actions/booking';

// Mock dependencies
jest.mock('@supabase/supabase-js', () => {
  const insertMock = jest.fn();
  const selectMock = jest.fn();
  const singleMock = jest.fn();

  return {
    createClient: jest.fn(() => ({
      from: jest.fn(() => ({
        insert: insertMock.mockReturnValue({
          select: selectMock.mockReturnValue({
            single: singleMock,
          }),
        }),
      })),
    })),
    _insertMock: insertMock,
    _singleMock: singleMock,
  };
});

jest.mock('nodemailer', () => {
  const sendMailMock = jest.fn();
  return {
    createTransport: jest.fn(() => ({
      sendMail: sendMailMock,
    })),
    _sendMailMock: sendMailMock,
  };
});

describe('Denteq Courier Booking Logic (submitBooking)', () => {
  const mockEnv = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-key',
    GMAIL_USER: 'test@gmail.com',
    GMAIL_APP_PASSWORD: 'app-password',
  };

  const validPayload = {
    firstName: 'Kevin',
    lastName: 'Easter',
    email: 'doctor@example.com',
    phone: '0999999999',
    city: 'Quito',
    mainStreet: 'Av Patria',
    crossStreet: 'Av Amazonas',
    reference: 'Frente al parque',
    houseNumber: 'N10-20',
    businessHours: '09:00 a 18:00',
    pickupDate: 'En 2 días laborables',
    question: 'Reparación de turbina',
    termsAccepted: true as const,
    language: 'es' as const,
  };

  beforeEach(() => {
    process.env = { ...mockEnv } as unknown as NodeJS.ProcessEnv;
    jest.clearAllMocks();

    const { _singleMock } = jest.requireMock('@supabase/supabase-js');
    _singleMock.mockResolvedValue({ data: { id: 'booking-123' }, error: null });
  });

  it('1. Successful Booking: inserts into DB and sends emails', async () => {
    const result = await submitBooking(validPayload);

    const { _insertMock } = jest.requireMock('@supabase/supabase-js');
    const { _sendMailMock } = jest.requireMock('nodemailer');

    expect(result.success).toBe(true);

    // Verify DB insert with correct fields
    expect(_insertMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ 
          email: 'doctor@example.com', 
          city: 'Quito',
          status: 'pending' 
        })
      ])
    );

    // Verify Emails (2 emails: 1 to doctor, 1 to admin)
    expect(_sendMailMock).toHaveBeenCalledTimes(2);
    expect(_sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'doctor@example.com' })
    );
    expect(_sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'denteq.ec@gmail.com' })
    );
  });

  it('2. Bot honeypot: ignores submission and returns success', async () => {
    const { _insertMock } = jest.requireMock('@supabase/supabase-js');
    const { _sendMailMock } = jest.requireMock('nodemailer');

    const result = await submitBooking({
      botField: 'I am a bot',
      firstName: 'Spam',
      lastName: 'Bot',
      email: 'spam@bot.com',
    });

    expect(result.success).toBe(true);
    
    // DB and Emails should NOT be called
    expect(_insertMock).not.toHaveBeenCalled();
    expect(_sendMailMock).not.toHaveBeenCalled();
  });

  it('3. Supabase Failure: handles database errors properly', async () => {
    const { _singleMock } = jest.requireMock('@supabase/supabase-js');
    _singleMock.mockResolvedValueOnce({ data: null, error: { message: 'Database constraint error' } });

    const result = await submitBooking(validPayload);

    const { _sendMailMock } = jest.requireMock('nodemailer');

    expect(result.success).toBe(false);
    // El usuario recibe un mensaje genérico, sin detalles técnicos de la BD
    expect(result.error).toBeDefined();
    expect(result.error).not.toContain('Database constraint error');
    
    // Emails should NOT be sent if DB insert fails
    expect(_sendMailMock).not.toHaveBeenCalled();
  });

  it('4. Server-side validation: rejects invalid payloads without touching DB or email', async () => {
    const { _insertMock } = jest.requireMock('@supabase/supabase-js');
    const { _sendMailMock } = jest.requireMock('nodemailer');

    const result = await submitBooking({
      firstName: 'Spam',
      lastName: 'Er',
      email: 'victim@example.com',
    });

    expect(result.success).toBe(false);
    expect(_insertMock).not.toHaveBeenCalled();
    expect(_sendMailMock).not.toHaveBeenCalled();
  });

  it('5. Rejects images that are not JPEG data URLs', async () => {
    const { _insertMock } = jest.requireMock('@supabase/supabase-js');

    const result = await submitBooking({
      ...validPayload,
      image: 'data:text/html;base64,PHNjcmlwdD4=',
    });

    expect(result.success).toBe(false);
    expect(_insertMock).not.toHaveBeenCalled();
  });

  it('6. Escapes user-provided HTML in the owner email', async () => {
    const { _sendMailMock } = jest.requireMock('nodemailer');

    await submitBooking({
      ...validPayload,
      question: '<a href="https://evil.example">Haz clic</a>',
    });

    const ownerMail = _sendMailMock.mock.calls
      .map((c: unknown[]) => c[0] as { to: string; html: string })
      .find((m: { to: string }) => m.to === 'denteq.ec@gmail.com');

    expect(ownerMail.html).not.toContain('<a href="https://evil.example">');
    expect(ownerMail.html).toContain('&lt;a href=&quot;https://evil.example&quot;&gt;');
  });
});
