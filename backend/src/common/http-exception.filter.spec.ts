import { ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { EventNotFoundError, ValidationError } from './domain-exceptions';
import { HttpExceptionFilter } from './http-exception.filter';

/**
 * Unit spec for the global error filter (≈ @ControllerAdvice):
 * every failure leaves as { error: { code, message, details } },
 * and unexpected errors never leak internals.
 */
describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  function host() {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const response = { status };
    const request = { method: 'GET', url: '/api/whatever' };
    const args = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => request,
      }),
    } as unknown as ArgumentsHost;
    return { args, status, json };
  }

  it('renders domain errors with their code and status', () => {
    const { args, status, json } = host();
    filter.catch(new EventNotFoundError('abc'), args);
    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      error: {
        code: 'EVENT_NOT_FOUND',
        message: 'Event abc was not found',
        details: [],
      },
    });
  });

  it('includes per-field details for validation errors', () => {
    const { args, status, json } = host();
    filter.catch(new ValidationError(['email: must be valid']), args);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: ['email: must be valid'],
      },
    });
  });

  it('maps framework HttpExceptions by status, including 429', () => {
    const { args, status, json } = host();
    filter.catch(
      new HttpException('ThrottlerException: Too Many Requests', 429),
      args,
    );
    expect(status).toHaveBeenCalledWith(HttpStatus.TOO_MANY_REQUESTS);
    expect(json.mock.calls[0][0].error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('maps unknown routes (404 HttpException) to NOT_FOUND', () => {
    const { args, json } = host();
    filter.catch(new HttpException('Cannot GET /api/nope', 404), args);
    expect(json.mock.calls[0][0].error.code).toBe('NOT_FOUND');
  });

  it('renders malformed-JSON body-parser errors as 400, not 500', () => {
    const { args, status, json } = host();
    // body-parser throws a SyntaxError carrying status 400 and a
    // `body` property; it is not an HttpException instance.
    const syntax = new SyntaxError('Unexpected token } in JSON') as Error & {
      status: number;
      body: string;
    };
    syntax.status = 400;
    syntax.body = '{oops';
    filter.catch(syntax, args);
    expect(status).toHaveBeenCalledWith(400);
    expect(json.mock.calls[0][0].error.code).toBe('VALIDATION_ERROR');
    expect(json.mock.calls[0][0].error.message).toBe('Malformed JSON body');
  });

  it('renders unexpected errors as 500 without leaking internals', () => {
    const { args, status, json } = host();
    filter.catch(
      new Error('db password is hunter2 at /srv/secret.ts:42'),
      args,
    );
    expect(status).toHaveBeenCalledWith(500);
    const body = json.mock.calls[0][0] as {
      error: { code: string; message: string; details: string[] };
    };
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('hunter2');
    expect(JSON.stringify(body)).not.toContain('secret.ts');
    expect(body.error.details).toEqual([]);
  });
});
