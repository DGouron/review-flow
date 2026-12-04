import type { TransportContext } from '@/modules/platform-integration/entities/transport/transportContext.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

const TRUSTED_HOP = '127.0.0.1';

export class TransportContextBuilder extends EntityBuilder<TransportContext, TransportContext> {
  constructor() {
    super({
      directSocketAddress: TRUSTED_HOP,
      trustedHopAddress: TRUSTED_HOP,
      forwardedProto: 'https',
      resolvedClientIp: '10.20.30.40',
      allowedCidrRanges: ['10.20.30.0/24'],
    });
  }

  withDirectSocketAddress(directSocketAddress: TransportContext['directSocketAddress']): this {
    this.props.directSocketAddress = directSocketAddress;
    return this;
  }

  withForwardedProto(forwardedProto: TransportContext['forwardedProto']): this {
    this.props.forwardedProto = forwardedProto;
    return this;
  }

  withResolvedClientIp(resolvedClientIp: TransportContext['resolvedClientIp']): this {
    this.props.resolvedClientIp = resolvedClientIp;
    return this;
  }

  withAllowedCidrRanges(allowedCidrRanges: TransportContext['allowedCidrRanges']): this {
    this.props.allowedCidrRanges = structuredClone(allowedCidrRanges);
    return this;
  }

  build(): TransportContext {
    return structuredClone(this.props);
  }
}
