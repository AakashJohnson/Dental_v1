// ── e-Signature stub + document register (C7 · FR-DOC-1/2/3 · D6) ────────────
// No external vendor (decision D6): a signature is a recorded object — signer
// name/role/timestamp + a SHA-256 content hash + a verification ID. Supports the
// dual-assessor and multi-EC signing the spec requires. A real e-sign provider
// can replace `signContent` without changing callers.
import crypto from 'crypto';

export function contentHash(content) {
  return crypto.createHash('sha256').update(typeof content === 'string' ? content : JSON.stringify(content)).digest('hex');
}

export function verificationId(prefix = 'DOC') {
  return `${prefix}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

// Sign `content` with one or more signers. Returns a register-ready record.
//   signers: [{ id, name, role }]
export function signDocument({ docType, content, signers = [], prefix = 'DOC' }) {
  const hash = contentHash(content);
  const now = new Date();
  return {
    docType,
    contentHash: hash,
    verificationId: verificationId(prefix),
    stub: true, // POC — not a CCA-licensed digital signature
    signatures: signers.map((s) => ({
      signerId: s.id,
      name: s.name,
      role: s.role,
      signedAt: now,
      // Per-signer signature = hash(content + signer) — deterministic stub.
      signature: contentHash(`${hash}:${s.id || s.name}`),
    })),
    signedAt: now,
  };
}

export default { signDocument, contentHash, verificationId };
