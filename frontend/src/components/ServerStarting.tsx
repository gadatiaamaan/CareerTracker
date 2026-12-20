import { Button } from '@/components/ui/button';

interface ServerStartingProps {
  /** True once the app has stopped retrying. */
  gaveUp: boolean;
  onRetry: () => void;
}

/** Shown while the API can't be reached. Free hosting puts the server to sleep, and waking it takes about a minute. */
export default function ServerStarting({ gaveUp, onRetry }: ServerStartingProps) {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div role="status" className="w-full max-w-[380px] text-center">
        <div className={`mx-auto mb-5 grid size-[34px] place-items-center rounded-[9px] bg-foreground font-mono text-[17px] text-background ${gaveUp ? '' : 'motion-safe:animate-pulse'}`}>
          M
        </div>
        <h1 className="mb-1.5 text-[20px] font-semibold tracking-[-0.01em]">
          {gaveUp ? 'Can’t reach the server' : 'Starting MyCareerTrack'}
        </h1>
        <p className="text-[13.5px] text-muted-foreground">
          {gaveUp
            ? 'It may be down or still being set up. Your saved data isn’t affected.'
            : 'The server sleeps when nobody is using it. Waking it up takes about a minute.'}
        </p>
        {gaveUp && <Button className="mt-5" onClick={onRetry}>Try again</Button>}
      </div>
    </main>
  );
}
