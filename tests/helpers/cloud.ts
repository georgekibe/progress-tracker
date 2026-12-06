import { BrowserContext } from '@playwright/test';

/**
 * A fake sync server shared by every browser context in a test, so two contexts act like
 * two devices (or two people) using the same online account store.
 * The app sees it through window.PT_BACKEND, the same interface the Supabase backend has.
 */
export class FakeCloud {
  users = new Map<string, { id: string; pw: string }>();
  rows = new Map<string, any>();
  offline = false;
  pushes = 0;

  async attach(ctx: BrowserContext) {
    await ctx.exposeBinding('__cloud', (_src, op: string, a: any) => {
      if (this.offline) return { error: 'Failed to fetch' };
      if (op === 'signup') {
        if (this.users.has(a.email)) return { error: 'User already registered' };
        const u = { id: 'u' + (this.users.size + 1), pw: a.pw }; this.users.set(a.email, u);
        return { user: { id: u.id, email: a.email } };
      }
      if (op === 'signin') {
        const u = this.users.get(a.email);
        if (!u || u.pw !== a.pw) return { error: 'Invalid login credentials' };
        return { user: { id: u.id, email: a.email } };
      }
      if (op === 'pull') return { row: this.rows.has(a.uid) ? { data: JSON.parse(JSON.stringify(this.rows.get(a.uid))) } : null };
      if (op === 'push') { this.rows.set(a.uid, a.data); this.pushes++; return {}; }
      return { error: 'unknown op' };
    });
    await ctx.addInitScript(() => {
      const call = async (op: string, a: any) => { const r = await (window as any).__cloud(op, a); if (r && r.error) throw new Error(r.error); return r; };
      const me = () => JSON.parse(localStorage.getItem('fake.session') || 'null');
      (window as any).PT_BACKEND = {
        session: async () => me(),
        signUp: async (email: string, pw: string) => { const r = await call('signup', { email, pw }); localStorage.setItem('fake.session', JSON.stringify(r.user)); return { user: r.user, needsConfirm: false }; },
        signIn: async (email: string, pw: string) => { const r = await call('signin', { email, pw }); localStorage.setItem('fake.session', JSON.stringify(r.user)); return r.user; },
        signOut: async () => localStorage.removeItem('fake.session'),
        pull: async () => (await call('pull', { uid: me().id })).row,
        push: async (data: any) => { await call('push', { uid: me().id, data }); },
      };
    });
  }
}
