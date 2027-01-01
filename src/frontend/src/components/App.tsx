import { useCallback, useEffect, useRef, useState } from 'react';
import { get } from 'aws-amplify/api';
import { isAuthError, requestError } from '../api';
import { getSession } from '../session';
import type { PublicRecording, RecordingPage } from '../../../types';
import type { OnLocked } from '../types';
import Form from './Form';
import Table from './Table';
import '../styles/App.css';

type Target = { cursor: string | null; history: (string | null)[] };
type Page = Target & { rows: PublicRecording[]; nextCursor: string | null };

const active = (row: PublicRecording) =>
  ['STARTING', 'QUEUED', 'PROCESSING'].includes(row.status);
const unlistedWaitMs = 2 * 60 * 1000;

function App({ onLocked }: { onLocked: OnLocked }) {
  const [page, setPage] = useState<Page>({
    rows: [],
    cursor: null,
    nextCursor: null,
    history: [],
  });
  const [target, setTarget] = useState<Target>({ cursor: null, history: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const pendingIds = useRef(new Map<string, number>());

  useEffect(() => {
    let subscribed = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inFlight = false;
    let delay = 10000;
    const schedule = () => {
      if (subscribed && !document.hidden) {
        timer = setTimeout(load, delay);
      }
    };

    async function load(foreground = false) {
      if (!subscribed || document.hidden || inFlight) {
        return;
      }

      clearTimeout(timer);

      if (getSession() === null) {
        onLocked('Your session expired. Enter the password again.');

        return;
      }

      inFlight = true;

      if (foreground) {
        setIsLoading(true);
      }

      let again = false;

      try {
        const operation = get({
          apiName: 'backend',
          path: '/file',
          options: {
            queryParams: {
              limit: '10',
              ...(target.cursor ? { cursor: target.cursor } : {}),
            },
          },
        });
        const response = await operation.response;
        const { Items, nextCursor = null } =
          (await response.body.json()) as RecordingPage;

        if (!subscribed) {
          return;
        }

        for (const [id, expiresAt] of pendingIds.current) {
          if (Date.now() >= expiresAt) {
            pendingIds.current.delete(id);
          }
        }

        Items.forEach((row) => pendingIds.current.delete(row.id));
        setPage({
          rows: Items,
          cursor: target.cursor,
          nextCursor,
          history: target.history,
        });
        setError('');
        delay = 10000;
        again =
          Items.some(active) ||
          (target.cursor === null && pendingIds.current.size > 0);
      } catch (err) {
        if (!subscribed) {
          return;
        }

        if (isAuthError(err) || getSession() === null) {
          subscribed = false;
          onLocked('Your session expired. Enter the password again.');

          return;
        }

        console.error(requestError(err).name);
        setError(
          'Recordings could not be loaded. Your current page is unchanged.',
        );
        delay = Math.min(delay * 2, 60000);
        again = true;
      } finally {
        inFlight = false;

        if (subscribed) {
          setIsLoading(false);
        }

        if (again) {
          schedule();
        }
      }
    }

    const visibility = () => {
      clearTimeout(timer);

      if (!document.hidden) {
        void load();
      }
    };

    void load(true);
    document.addEventListener('visibilitychange', visibility);

    return () => {
      subscribed = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [target, onLocked]);

  const accepted = useCallback((row: PublicRecording) => {
    pendingIds.current.set(row.id, Date.now() + unlistedWaitMs);
    setTarget({ cursor: null, history: [] });
  }, []);
  const deleted = useCallback((id: string) => {
    pendingIds.current.delete(id);
    setTarget({ cursor: null, history: [] });
  }, []);
  const checked = useCallback((row: PublicRecording) => {
    pendingIds.current.set(row.id, Date.now() + unlistedWaitMs);

    setPage((current) => ({
      ...current,
      rows: current.rows.map((old) => (old.id === row.id ? row : old)),
    }));
    setTarget((current) => ({ ...current }));
  }, []);

  return (
    <div className="container">
      <div className="header">
        <h1>Text to speech converter</h1>
        <button type="button" onClick={() => onLocked()}>
          Lock
        </button>
      </div>
      <Form
        onAccepted={accepted}
        onChecked={checked}
        onLocked={onLocked}
        recordings={page.rows}
      />
      {error && (
        <div role="alert">
          {error}{' '}
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setTarget((current) => ({ ...current }))}
          >
            Retry
          </button>
        </div>
      )}
      <Table
        rows={page.rows}
        isLoading={isLoading}
        onDeleted={deleted}
        onChecked={checked}
        onLocked={onLocked}
      />
      <nav aria-label="Recording pages" className="pagination">
        <button
          type="button"
          disabled={isLoading || page.history.length === 0}
          onClick={() => {
            setTarget({
              cursor: page.history.at(-1) ?? null,
              history: page.history.slice(0, -1),
            });
          }}
        >
          Previous
        </button>
        <span>Page {page.history.length + 1}</span>
        <button
          type="button"
          disabled={isLoading || !page.nextCursor}
          onClick={() => {
            setTarget({
              cursor: page.nextCursor,
              history: [...page.history, page.cursor],
            });
          }}
        >
          Next
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() =>
            setTarget({ cursor: page.cursor, history: page.history })
          }
        >
          Refresh
        </button>
      </nav>
    </div>
  );
}

export default App;
