<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Media queries reuse the generated authenticated client through `src/lib/media-client.ts` for their explicit schema contracts; this keeps media typing isolated when Cloud schema regeneration is unavailable, without creating another auth session.
- Verification category options and normalization live in a browser-safe shared module; keep the existing request field for compatibility with pending requests and the gradual database migration.
- Settings tiles reveal a single inline panel and move focus and scroll to it, respecting reduced motion, so forms remain discoverable below the grid on phones.
- External database migration uses an isolated destination and a verified cutover; currently connected database tools target the source and must never be treated as destination access.
- New community media uploads use the shared browser upload adapter, renewing expiring authenticated sessions before sending and never automatically retrying rejected uploads; persist the returned media URL and preserve legacy storage reads. Verification portraits must retain private owner/staff access before switching providers. Why: large uploads must not start with stale sessions or duplicate sends.
- Retired frontend sections are removed with their route, query hooks and exclusive components; preserve stored data and audit history unless a separate database cleanup is requested, to avoid affecting migration backups.
- The CEO UI (Espace CEO, Add Admin) is shown only to FOUNDER_CEO_ID in src/lib/roles.ts with the ceo role; admin tiles need admin role. Why: extra ceo rows exist in the external DB, UI must never expose CEO tools to others.
- Keep article query utilities in the plain TypeScript module and editor JSX in ArticleEditor.tsx. Why: putting JSX in the query module breaks production compilation and its exported query functions.
- Gazzeta interactions use verified-member RLS, immutable unique likes, same-article reply foreign keys and server-timed unique views via database RPCs; keep view identities private and derive counts from stored rows. Why: browser controls must not be the authority for access, timing or deduplication.
