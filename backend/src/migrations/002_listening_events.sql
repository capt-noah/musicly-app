-- Private to the authenticated Tone backend. Device identities never grant database access.
CREATE TABLE IF NOT EXISTS public.listening_events (
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    event_id uuid NOT NULL,
    sync_id bigint GENERATED ALWAYS AS IDENTITY,
    track_key text NOT NULL CHECK (octet_length(track_key) BETWEEN 1 AND 8192),
    played_at double precision NOT NULL CHECK (played_at BETWEEN 0 AND 253402300799),
    PRIMARY KEY (user_id, event_id),
    UNIQUE (user_id, sync_id)
);

ALTER TABLE public.listening_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.listening_events FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON public.listening_events FROM anon;
    END IF;
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON public.listening_events FROM authenticated;
    END IF;
END
$$;
