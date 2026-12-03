import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** Create a throwaway repository from a { "path": "content" } map. */
export function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "htt-test-"));
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, ...path.split("/"));
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

export function cleanup(root: string): void {
  rmSync(root, { recursive: true, force: true });
}

export const STORAGE_RS = `
// Write-ahead log with crash recovery.
pub fn commit(&mut self) -> io::Result<()> {
    self.wal.write_all(&self.buf)?;
    self.wal.sync_all()?;      // fsync the journal before the checkpoint
    self.dir.sync_all()?;      // fsync the directory entry
    self.checkpoint()?;
    Ok(())
}
// recovery: replay the journal, stop at a torn write
pub fn recover(&mut self) { let _guard = self.mutex.lock(); /* replay wal */ }
`;

export const LEASE_GO = `
package lock
// Lease with fencing token; the leader renews on heartbeat.
func (s *Server) Grant(c *Client) { s.mutex.Lock(); defer s.mutex.Unlock(); s.lease.token++ }
// retry is idempotent: dedup by request id, quorum of replicas must ack.
`;

export const BUTTON_TSX = `
export function Button({ label, onClick }: Props) {
  return <button className="btn" onClick={onClick}>{label}</button>;
}
`;

export const CRUD_PY = `
def list_users(db):
    return db.query(User).all()

def get_user(db, user_id):
    return db.get(User, user_id)
`;
