// DEV ONLY. A stand-in for the backend, installed over `fetch` while a preview is open.
// The real services, schemas and stores run unchanged; only the network underneath them
// is replaced. Requests to the app's API base URL are answered from the fixtures. Requests
// to the same origin (the dev bundle and its fonts) pass through. Anything else is refused,
// so a preview can never reach a real server. Blocked URLs are listed in `blocked`.
import { getApiBaseUrl } from '../../services/api/client';
import type { PreviewScenario } from './fixtures';

export const blocked: string[] = [];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function serverError(): Response {
  return json(500, { error: { code: 'PREVIEW_FORCED_ERROR', message: 'Synthetic server error for the preview.' } });
}

const ACTION_PATH = /^\/medications\/doses\/([^/]+)\/action$/;
const ACTIONS = new Set(['TAKEN', 'SKIPPED', 'SNOOZED', 'PENDING', 'MISSED']);

/** Answers one API call from the scenario. A dose action changes the scenario's own doses. */
export function answer(
  scenario: PreviewScenario,
  method: string,
  path: string,
  query: URLSearchParams,
  body: unknown = null,
): Response {
  if (scenario.apiFails) return serverError();

  const action = ACTION_PATH.exec(path);
  if (action && (method === 'POST' || method === 'PATCH') && scenario.actionFails) return serverError();
  if (action && (method === 'POST' || method === 'PATCH')) {
    const index = scenario.doses.findIndex((d) => d.id === decodeURIComponent(action[1]!));
    const b = (body ?? {}) as { action?: string; actionTime?: string; skipReason?: string };
    if (index < 0) return json(404, { error: { code: 'NOT_FOUND', message: 'No such dose in the preview.' } });
    if (!b.action || !ACTIONS.has(b.action)) {
      return json(400, { error: { code: 'VALIDATION_ERROR', message: 'Unknown action.' } });
    }
    const now = new Date().toISOString();
    const updated = {
      ...scenario.doses[index]!,
      status: b.action as (typeof scenario.doses)[number]['status'],
      actionTime: b.action === 'PENDING' ? null : (method === 'POST' && b.actionTime) || now,
      skipReason: b.action === 'SKIPPED' && b.skipReason ? (b.skipReason as (typeof scenario.doses)[number]['skipReason']) : null,
      updatedAt: now,
    };
    scenario.doses[index] = updated;
    return json(200, { data: updated, message: 'Recorded in the preview.' });
  }

  if (method === 'GET' && path === '/patient/health-profile') {
    return json(200, { data: scenario.healthProfile });
  }
  if (method === 'GET' && path === '/patient/emergency-contact') {
    return json(200, { data: scenario.emergencyContact });
  }
  if (method === 'GET' && path === '/patient/implants') {
    return json(200, { data: scenario.implants });
  }
  if (method === 'GET' && path === '/records') {
    return json(200, { data: query.get('pending') === 'true' ? scenario.reviewRecords : scenario.records });
  }
  if (method === 'GET' && path === '/records/summary') {
    // The saved records only; the fixtures stand in for them. Counts, and type and date for the 3 newest.
    const newest = [...scenario.records].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 3);
    return json(200, {
      data: {
        documents: { count: scenario.records.length },
        conditions: scenario.conditionsSummary,
        measurements: scenario.measurementsSummary,
        recent: newest.map((r) => ({
          id: r.id,
          title: r.title,
          documentType: r.documentType,
          documentDate: r.documentDate,
          verificationStatus: r.verificationStatus,
          isRestricted: r.isRestricted,
          savedAt: r.createdAt,
        })),
      },
    });
  }
  if (method === 'GET' && path === '/medications') {
    const status = query.get('status');
    const data = status ? scenario.medications.filter((m) => m.status === status) : scenario.medications;
    return json(200, { data });
  }
  if (method === 'GET' && path === '/medications/doses') {
    return json(200, { data: scenario.doses });
  }
  return json(404, { error: { code: 'NOT_FOUND', message: 'Not part of the preview.' } });
}

/** Installs the fake backend over `fetch`. Returns a function that restores the real one. */
export function installPreviewApi(scenario: PreviewScenario): () => void {
  const realFetch = globalThis.fetch;
  const base = getApiBaseUrl().replace(/\/+$/, '');
  blocked.length = 0;

  const fake = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith(base)) {
      const method = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
      if (scenario.loading) return new Promise<Response>(() => {});
      if (scenario.actionHangs && /\/medications\/doses\/[^/]+\/action$/.test(url.split('?')[0]!)) {
        return new Promise<Response>(() => {});
      }
      const parsed = new URL(url);
      const path = parsed.pathname.slice(new URL(base).pathname.length) || '/';
      let body: unknown = null;
      if (typeof init?.body === 'string') {
        try {
          body = JSON.parse(init.body);
        } catch {
          body = null;
        }
      }
      return answer(scenario, method, path, parsed.searchParams, body);
    }
    const origin = typeof location !== 'undefined' ? location.origin : '';
    if (url.startsWith('/') || (origin !== '' && url.startsWith(origin)) || url.startsWith('data:') || url.startsWith('blob:')) {
      return realFetch(input as RequestInfo, init);
    }
    blocked.push(url);
    throw new TypeError('Network is disabled in the screen preview.');
  };

  globalThis.fetch = fake as typeof fetch;
  return () => {
    globalThis.fetch = realFetch;
  };
}
