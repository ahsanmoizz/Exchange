import { ethers } from 'ethers';

export class WalletAuthService {
  private readonly messagePrefix = 'UFA Authentication\n\n';
  private readonly messageSuffix = '\n\nNonce: ';

  generateAuthMessage(walletAddress: string, nonce: string): string {
    return `${this.messagePrefix}Sign this message to authenticate with Universal Finance AI.${this.messageSuffix}${nonce}`;
  }

  verifySignature(message: string, signature: string, expectedAddress: string): boolean {
    try {
      const recoveredAddress = ethers.verifyMessage(message, signature);
      return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase();
    } catch (error) {
      return false;
    }
  }

  generateNonce(): string {
    // Generate a random 32-byte nonce
    return ethers.hexlify(ethers.randomBytes(32));
  }

  validateWalletAddress(address: string): boolean {
    try {
      return ethers.isAddress(address);
    } catch (error) {
      return false;
    }
  }

  normalizeAddress(address: string): string {
    return ethers.getAddress(address);
  }
}