CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'STUDENT')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX users_role_created_at_idx ON users (role, created_at DESC);

CREATE TABLE curriculum_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    topic TEXT NOT NULL CHECK (char_length(topic) BETWEEN 3 AND 240),
    audience TEXT NOT NULL CHECK (char_length(audience) BETWEEN 2 AND 240),
    draft_json JSONB NOT NULL CHECK (jsonb_typeof(draft_json) = 'object'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX curriculum_drafts_created_at_idx ON curriculum_drafts (created_at DESC);
