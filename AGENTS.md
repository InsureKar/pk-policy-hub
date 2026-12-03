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

- Client creation and editing share the Clients form; edits submit only changed information through the existing browser client and RLS, preserving ownership, permissions and linked deal data.
- Deal correction controls use an explicit schema-field catalog, exclude generated financial and audit-identity fields, and write through the authenticated browser client and RLS; ordinary-user instalment locks remain separate from manager correction access.
- Applied accounting-payment corrections use a database trigger that replays the existing specific-instalment-first/FIFO allocation and rejects mixed manual balances or settled commission conflicts rather than silently corrupting balances; payment insertion and financial rates stay unchanged.
- New deals use a stable per-attempt submission key and a SECURITY INVOKER database RPC with an advisory lock and unique index; retries return the authorized existing deal without replaying linked inserts, preserving RLS and existing triggers. Save handlers acquire a synchronous guard before awaiting requests.
- Travel Posting delivery tracking lives in a separate role-restricted table, never the reconciliation status; absent legacy tracking rows use the default, so ordinary reads and unrelated posting edits cannot expose or overwrite it.
- Refunds access is enforced in the database through refund_allows()/can_see_refund(); remarks live in a separate table so they can be permission-gated — keep UI checks aligned with these functions.
- Refund attachments use a separate private bucket and refund-linked metadata; document reads follow refund visibility and uploads require refund edit access, preventing owner-only storage policies from exposing another user's refund.
- Dashboard overview publishes its filtered deal IDs to the dashboard cards; cards intersect those IDs with their existing visibility-scoped data and retain the centralized financial engine, so period/DO selection stays consistent without duplicating date rules or changing unrelated charts and targets.
- Deal Excel exports use paginated authenticated browser reads, existing visibility scope, and stored values; a separate creation-date period selector and prepared-download step avoid changing list filters or financial logic.
- Travel policy commission above 45% is allowed for all users; a DB trigger sets travel_posting_rows.commission_approval (pending for non-managers, notifies Admin/Management) and only managers can change it — approval is a flag only and never alters posting calculations.
- Referral leads live in referral_persons/referral_leads; access is enforced by RLS (Admin/Management full, linked referrer only their own leads and only assignment/status/notes via trigger, assignees and their Team Leads read-only) so the UI never decides access.
- Deal reassignment is guarded by a BEFORE UPDATE trigger: assignee can never be cleared, DOs cannot reassign, Team Leads only within their team; insert-time assignment stays in tg_deals_autofill.
- Lead stages are rows in deal_stages; code keys only on is_won/is_lost, 'Invoice Issued' and 'Lost with Reason' (reason enforced by tg_deals_lost_reason). Stage remarks are append-only in deal_stage_remarks.
- Stage reporting categories come from stageCategory() in StageMultiSelect.tsx (is_won/is_lost flags; Junk and On Hold are separate, never Lost); the funnel stage filter feeds the same filtered deal IDs as the other dashboard filters.
