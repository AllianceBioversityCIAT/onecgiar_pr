// @akili-spec bugfix/itsm-1529-stale-tag-notifications
/**
 * FROZEN once migration `1794000000000-STN-BackfillTaggedNotificationLinks` ships.
 *
 * This module is imported by that migration. Never edit it after the migration reaches `master`;
 * change behaviour with a NEW migration (and a new matcher file), per `src/CLAUDE.md` section 9.
 *
 * ITSM-1529 / STN-DD-5 (JD-4, JD-6, JD-9) - matches the stored text of a tagged notification
 * (`RESULT_CENTER_TAGGED`, `RESULT_BILATERAL_PROJECT_TAGGED`) against ONE result's link rows
 * (`results_center`, `results_by_projects`, of any state).
 *
 * Rules:
 *  - comparison is trimmed, case-insensitive, EXACT equality; never a substring;
 *  - the owner suffix `(<owner>)` is stripped only as the LAST top-level parenthesised group, and
 *    the group is BALANCED: an owner label may itself contain parentheses (real PROD sample
 *    `C-A511 (CIAT (Alliance))`, owner `CIAT (Alliance)`);
 *  - several distinct link rows matching (shared acronym, duplicate `short_name`, two link rows
 *    for the same Center or project) is `ambiguous`, never "the first";
 *  - no match is `none`.
 *
 * Stored shapes (design P-17): Center C1 `created by X has tagged the <acronym|code|name>. Click
 * to see the result.`, C2 `reported by X has tagged the <name|center_id>. Click to see the
 * result.`, C3 bare `<acronym|code>`. Project P1 `created by X has tagged the <short|full>. Click
 * ...`, P2 bare `<short|full>`, P3 `<code> (<owner>)`, P4 `reported by X has tagged the <code> of
 * your center. Click ...`, P5 P4 + ` (<owner>)`, P6 `<reporter> has tagged the bilateral project
 * <code> from your center (<owner>)`. In every project shape the code may be the fallback
 * `project <id>`.
 */

export type TaggedLinkKind = 'center' | 'project';

export interface CenterLink {
  id: number;
  acronym?: string | null;
  name?: string | null;
  centerCode?: string | null;
}

export interface ProjectLink {
  id: number;
  projectId?: number | string | null;
  shortName?: string | null;
  fullName?: string | null;
}

export interface ResultLinks {
  centers: CenterLink[];
  projects: ProjectLink[];
}

export interface TaggedRowInput {
  resultId: number;
  kind: TaggedLinkKind;
  text: string | null | undefined;
}

export type TaggedLinkMatch =
  | { outcome: 'match'; linkId: number }
  | { outcome: 'none' }
  | { outcome: 'ambiguous' };

const NONE: TaggedLinkMatch = { outcome: 'none' };
const AMBIGUOUS: TaggedLinkMatch = { outcome: 'ambiguous' };

const normalize = (value: unknown): string =>
  value === null || value === undefined
    ? ''
    : String(value).trim().toLowerCase();

/** `<lead-in> has tagged the <label>. Click to see the result.` (C1, C2, P1, P4, P5). */
const COMPOSED =
  /^[\s\S]*? has tagged the ([\s\S]+?)\.\s*Click to see the result\.\s*$/i;
/** P6 head: `<reporter> has tagged the bilateral project <code> from your center (<owner>)`. */
const BILATERAL_HEAD = /^[\s\S]*? has tagged the bilateral project ([\s\S]+)$/i;
const FROM_YOUR_CENTER = / from your center$/i;
const OF_YOUR_CENTER = / of your center$/i;
const PROJECT_FALLBACK = /^project (\d+)$/i;

/**
 * Splits a trailing top-level parenthesised group, balanced: `<head> (<owner>)` -> head and owner.
 * Walks back from the final `)` to its matching `(`, so `X (CIAT (Alliance))` yields owner
 * `CIAT (Alliance)`, and `Seeds (Phase 2) project (ABC)` yields owner `ABC`. Returns `null` when
 * the text does not end with a group, the group is unbalanced, or its contents are empty.
 */
const splitLastGroup = (
  value: string,
): { head: string; owner: string } | null => {
  const text = value.trimEnd();
  if (!text.endsWith(')')) return null;
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    const char = text[i];
    if (char === ')') depth++;
    else if (char === '(') {
      depth--;
      if (depth === 0) {
        const owner = text.slice(i + 1, -1).trim();
        return owner ? { head: text.slice(0, i), owner } : null;
      }
    }
  }
  return null;
};

const unwrapComposed = (text: string): string | null => {
  const composed = text.match(COMPOSED);
  return composed ? composed[1] : null;
};

/** P6: the project code between `bilateral project ` and ` from your center (<owner>)`. */
const unwrapBilateral = (text: string): string | null => {
  const head = text.match(BILATERAL_HEAD);
  if (!head) return null;
  const group = splitLastGroup(head[1]);
  if (!group) return null;
  const beforeOwner = group.head.trimEnd();
  if (!FROM_YOUR_CENTER.test(beforeOwner)) return null;
  const code = beforeOwner.replace(FROM_YOUR_CENTER, '').trim();
  return code || null;
};

const resolve = (ids: Set<number>): TaggedLinkMatch => {
  if (ids.size === 0) return NONE;
  if (ids.size > 1) return AMBIGUOUS;
  return { outcome: 'match', linkId: [...ids][0] };
};

export function matchCenterTaggedText(
  text: string | null | undefined,
  links: CenterLink[],
): TaggedLinkMatch {
  const raw = String(text ?? '');
  const label = normalize(unwrapComposed(raw) ?? raw);
  if (!label) return NONE;

  const ids = new Set<number>();
  for (const link of links) {
    const keys = [link.acronym, link.name, link.centerCode].map(normalize);
    if (keys.some((key) => key !== '' && key === label)) ids.add(link.id);
  }
  return resolve(ids);
}

/**
 * Candidate project codes of a stored text. P6 names its code exactly. For the composed and bare
 * shapes the label is tried as is, without its owner suffix (P3, P5) and without ` of your center`
 * (P4, P5): a label that is itself a project name ending in a group (`Seeds (Phase 2)`) still
 * matches as is, and a clash with another project is `ambiguous` rather than a guess.
 */
const projectCandidates = (text: string): string[] => {
  const bilateral = unwrapBilateral(text);
  if (bilateral !== null) return [normalize(bilateral)].filter(Boolean);

  const label = (unwrapComposed(text) ?? text).trim();
  const withoutOwner = (splitLastGroup(label)?.head ?? label).trim();
  const candidates = new Set<string>([
    label,
    withoutOwner,
    label.replace(OF_YOUR_CENTER, '').trim(),
    withoutOwner.replace(OF_YOUR_CENTER, '').trim(),
  ]);
  return [...candidates].map(normalize).filter(Boolean);
};

export function matchProjectTaggedText(
  text: string | null | undefined,
  links: ProjectLink[],
): TaggedLinkMatch {
  const candidates = projectCandidates(String(text ?? ''));
  if (!candidates.length) return NONE;

  const ids = new Set<number>();
  for (const link of links) {
    const names = [link.shortName, link.fullName].map(normalize);
    const projectId = normalize(link.projectId);
    const hit = candidates.some((candidate) => {
      if (names.some((name) => name !== '' && name === candidate)) return true;
      const fallback = candidate.match(PROJECT_FALLBACK);
      return !!fallback && projectId !== '' && projectId === fallback[1];
    });
    if (hit) ids.add(link.id);
  }
  return resolve(ids);
}

/**
 * Resolves one stored row against the link rows of ITS OWN result only. A label that exists only
 * in another result never matches.
 */
export function resolveTaggedRow(
  row: TaggedRowInput,
  linksByResult: ReadonlyMap<number, ResultLinks>,
): TaggedLinkMatch {
  const links = linksByResult.get(row.resultId);
  if (!links) return NONE;
  return row.kind === 'center'
    ? matchCenterTaggedText(row.text, links.centers)
    : matchProjectTaggedText(row.text, links.projects);
}
