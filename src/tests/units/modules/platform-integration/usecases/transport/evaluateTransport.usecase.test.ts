import { describe, it, expect } from 'vitest';

import { evaluateTransport } from '@/modules/platform-integration/usecases/transport/evaluateTransport.usecase.js';
import { TransportContextBuilder } from '@/tests/builders/transportContext.builder.js';

describe('evaluateTransport', () => {
  describe('AC1 - untrusted socket', () => {
    it('rejects with 403 when the direct socket address is not the trusted hop, ignoring headers', () => {
      const context = new TransportContextBuilder()
        .withDirectSocketAddress('203.0.113.7')
        .withForwardedProto('https')
        .withResolvedClientIp('10.20.30.40')
        .build();

      const decision = evaluateTransport(context);

      expect(decision).toEqual({ kind: 'reject', status: 403, reason: 'untrusted-socket' });
    });

    it('does not consult the protocol or client ip once the socket fails', () => {
      const context = new TransportContextBuilder()
        .withDirectSocketAddress('203.0.113.7')
        .withForwardedProto('http')
        .withResolvedClientIp(null)
        .withAllowedCidrRanges([])
        .build();

      const decision = evaluateTransport(context);

      expect(decision.kind).toBe('reject');
    });
  });

  describe('AC2 - non-https', () => {
    it('rejects with 403 when the forwarded protocol is not https', () => {
      const context = new TransportContextBuilder().withForwardedProto('http').build();

      const decision = evaluateTransport(context);

      expect(decision).toEqual({ kind: 'reject', status: 403, reason: 'non-https' });
    });

    it('rejects with 403 when no forwarded protocol is present', () => {
      const context = new TransportContextBuilder().withForwardedProto(null).build();

      const decision = evaluateTransport(context);

      expect(decision).toEqual({ kind: 'reject', status: 403, reason: 'non-https' });
    });
  });

  describe('AC3 - allowlisted, https, hop-trusted', () => {
    it('accepts a fully valid transport context', () => {
      const context = new TransportContextBuilder().build();

      const decision = evaluateTransport(context);

      expect(decision).toEqual({ kind: 'accept' });
    });
  });

  describe('AC4 - off-allowlist', () => {
    it('rejects with 403 when the resolved client ip is outside every configured range', () => {
      const context = new TransportContextBuilder()
        .withResolvedClientIp('192.168.1.1')
        .withAllowedCidrRanges(['10.20.30.0/24'])
        .build();

      const decision = evaluateTransport(context);

      expect(decision).toEqual({ kind: 'reject', status: 403, reason: 'off-allowlist' });
    });

    it('rejects with 403 when the client ip could not be resolved', () => {
      const context = new TransportContextBuilder().withResolvedClientIp(null).build();

      const decision = evaluateTransport(context);

      expect(decision).toEqual({ kind: 'reject', status: 403, reason: 'off-allowlist' });
    });

    it('accepts when the resolved client ip falls inside one of several ranges', () => {
      const context = new TransportContextBuilder()
        .withResolvedClientIp('172.16.5.9')
        .withAllowedCidrRanges(['10.0.0.0/8', '172.16.0.0/12'])
        .build();

      const decision = evaluateTransport(context);

      expect(decision).toEqual({ kind: 'accept' });
    });
  });
});
