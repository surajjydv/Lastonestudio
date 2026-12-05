use argon2::{
    Argon2,
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng},
};
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use chrono::{Duration, Utc};
use jsonwebtoken::{DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::{PgPool, Row, postgres::PgPoolOptions};
use std::{
    collections::{HashMap, VecDeque},
    env,
    net::SocketAddr,
    sync::Arc,
    time::{Duration as StdDuration, Instant},
};
use subtle::ConstantTimeEq;
use tokio::sync::Mutex;
use uuid::Uuid;

const TOKEN_LIFETIME_HOURS: i64 = 8;
const AI_REQUESTS_PER_MINUTE: usize = 12;

#[derive(Clone)]
struct AppState {
    pool: PgPool,
    ai_service_url: String,
    ai_service_token: String,
    signup_code: String,
    jwt_secret: String,
    client: reqwest::Client,
    rate_limits: Arc<Mutex<HashMap<String, VecDeque<Instant>>>>,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
enum Role {
    Owner,
    Admin,
    Student,
}

impl Role {
    fn from_database(value: &str) -> Result<Self, ApiError> {
        match value {
            "OWNER" => Ok(Self::Owner),
            "ADMIN" => Ok(Self::Admin),
            "STUDENT" => Ok(Self::Student),
            _ => Err(ApiError::internal("Stored user role is invalid.")),
        }
    }

    fn can_manage_curriculum(&self) -> bool {
        matches!(self, Self::Owner | Self::Admin)
    }
}

#[derive(Debug, Deserialize, Serialize)]
struct Claims {
    sub: Uuid,
    email: String,
    role: Role,
    exp: usize,
}

#[derive(Deserialize)]
struct Credentials {
    email: String,
    password: String,
}

#[derive(Deserialize)]
struct AdminInput {
    email: String,
    password: String,
}

#[derive(Serialize)]
struct UserResponse {
    id: Uuid,
    email: String,
    role: Role,
}

#[derive(Serialize)]
struct AuthResponse {
    token: String,
    user: UserResponse,
}

#[derive(Deserialize)]
struct DraftInput {
    topic: String,
    audience: String,
    draft: Value,
}

#[derive(Serialize)]
struct DraftRecord {
    id: Uuid,
    topic: String,
    audience: String,
    draft: Value,
    created_at: chrono::DateTime<Utc>,
}

#[derive(Debug)]
struct ApiError {
    status: StatusCode,
    detail: String,
}

impl ApiError {
    fn new(status: StatusCode, detail: impl Into<String>) -> Self {
        Self {
            status,
            detail: detail.into(),
        }
    }

    fn internal(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::INTERNAL_SERVER_ERROR, detail)
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.status, Json(json!({ "detail": self.detail }))).into_response()
    }
}

impl std::fmt::Display for ApiError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(&self.detail)
    }
}

impl std::error::Error for ApiError {}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(env::var("RUST_LOG").unwrap_or_else(|_| "lastone_api=info".into()))
        .init();

    let database_url = required_env("DATABASE_URL")?;
    let jwt_secret = required_env("JWT_SECRET")?;
    if jwt_secret.len() < 32 {
        return Err("JWT_SECRET must be at least 32 characters.".into());
    }
    let ai_service_token = required_env("AI_SERVICE_TOKEN")?;
    let signup_code = required_env("STUDENT_SIGNUP_CODE")?;
    if ai_service_token.len() < 32 || signup_code.len() < 16 {
        return Err(
            "AI_SERVICE_TOKEN must be at least 32 characters and STUDENT_SIGNUP_CODE at least 16."
                .into(),
        );
    }
    let bootstrap_email = normalize_email(&required_env("BOOTSTRAP_ADMIN_EMAIL")?)?;
    let bootstrap_password = required_env("BOOTSTRAP_ADMIN_PASSWORD")?;
    if bootstrap_password.len() < 14 {
        return Err("BOOTSTRAP_ADMIN_PASSWORD must be at least 14 characters.".into());
    }

    let pool = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await?;
    sqlx::migrate!("./migrations").run(&pool).await?;
    bootstrap_admin(&pool, &bootstrap_email, bootstrap_password).await?;

    let address: SocketAddr = env::var("API_BIND")
        .unwrap_or_else(|_| "127.0.0.1:8081".to_string())
        .parse()?;
    let state = Arc::new(AppState {
        pool,
        ai_service_url: env::var("AI_SERVICE_URL")
            .unwrap_or_else(|_| "http://127.0.0.1:8000".to_string()),
        ai_service_token,
        signup_code,
        jwt_secret,
        client: reqwest::Client::builder()
            .timeout(StdDuration::from_secs(95))
            .build()?,
        rate_limits: Arc::new(Mutex::new(HashMap::new())),
    });

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/auth/register", post(register))
        .route("/api/auth/login", post(login))
        .route("/api/auth/me", get(current_user))
        .route("/api/admin/admins", post(create_admin))
        .route("/api/ai/curriculum/draft", post(draft_curriculum))
        .route("/api/ai/tutor", post(tutor))
        .route("/api/curriculum/drafts", get(list_drafts).post(save_draft))
        .layer(DefaultBodyLimit::max(64 * 1024))
        .with_state(state);

    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(%address, "Rust API listening");
    axum::serve(listener, app).await?;
    Ok(())
}

fn required_env(key: &str) -> Result<String, Box<dyn std::error::Error>> {
    env::var(key).map_err(|_| format!("{key} must be configured").into())
}

async fn bootstrap_admin(
    pool: &PgPool,
    email: &str,
    password: String,
) -> Result<(), Box<dyn std::error::Error>> {
    let owner_exists: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM users WHERE role = 'OWNER')")
            .fetch_one(pool)
            .await?;
    if owner_exists {
        return Ok(());
    }

    let password_hash = hash_password(password).await?;
    sqlx::query(
        "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'OWNER') ON CONFLICT (email) DO NOTHING",
    )
    .bind(email)
    .bind(password_hash)
    .execute(pool)
    .await?;

    let owner_exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM users WHERE email = $1 AND role = 'OWNER')",
    )
    .bind(email)
    .fetch_one(pool)
    .await?;
    if !owner_exists {
        return Err("Bootstrap admin email already belongs to a non-owner account.".into());
    }
    Ok(())
}

async fn health(State(state): State<Arc<AppState>>) -> Result<Json<Value>, ApiError> {
    sqlx::query("SELECT 1")
        .execute(&state.pool)
        .await
        .map_err(|error| {
            tracing::error!(error = %error, "Database health check failed");
            ApiError::new(StatusCode::SERVICE_UNAVAILABLE, "Database is unavailable.")
        })?;
    Ok(Json(json!({ "status": "ok", "service": "rust-api" })))
}

async fn register(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(input): Json<Credentials>,
) -> Result<Json<AuthResponse>, ApiError> {
    let email = normalize_email(&input.email)?;
    if !constant_time_eq(
        headers
            .get("x-student-signup-code")
            .and_then(|value| value.to_str().ok())
            .unwrap_or("")
            .as_bytes(),
        state.signup_code.as_bytes(),
    ) {
        return Err(ApiError::new(
            StatusCode::FORBIDDEN,
            "A valid student signup code is required.",
        ));
    }
    validate_password(&input.password)?;
    enforce_rate_limit(&state, &format!("register:{email}"), 5).await?;
    let password_hash = hash_password(input.password).await?;
    let result = sqlx::query(
        "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'STUDENT') ON CONFLICT (email) DO NOTHING",
    )
    .bind(&email)
    .bind(password_hash)
    .execute(&state.pool)
    .await
    .map_err(|error| {
        tracing::error!(error = %error, "Student account creation failed");
        ApiError::internal("Unable to create the account.")
    })?;
    if result.rows_affected() == 0 {
        return Err(ApiError::new(
            StatusCode::CONFLICT,
            "An account with this email already exists.",
        ));
    }
    let user = get_user_by_email(&state.pool, &email).await?;
    Ok(Json(create_auth_response(&state, user)?))
}

async fn login(
    State(state): State<Arc<AppState>>,
    Json(input): Json<Credentials>,
) -> Result<Json<AuthResponse>, ApiError> {
    let email = normalize_email(&input.email)?;
    validate_password(&input.password)?;
    enforce_rate_limit(&state, &format!("login:{email}"), 8).await?;

    let row = sqlx::query("SELECT id, email, password_hash, role FROM users WHERE email = $1")
        .bind(&email)
        .fetch_optional(&state.pool)
        .await
        .map_err(|error| {
            tracing::error!(error = %error, "Account lookup failed");
            ApiError::internal("Unable to sign in.")
        })?;
    let Some(row) = row else {
        return Err(ApiError::new(
            StatusCode::UNAUTHORIZED,
            "Email or password is incorrect.",
        ));
    };

    let password_hash: String = row.try_get("password_hash").map_err(ApiError::from)?;
    if !verify_password(input.password, password_hash).await? {
        return Err(ApiError::new(
            StatusCode::UNAUTHORIZED,
            "Email or password is incorrect.",
        ));
    }
    let user = user_from_row(&row)?;
    Ok(Json(create_auth_response(&state, user)?))
}

async fn current_user(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<UserResponse>, ApiError> {
    let claims = authenticate(&state, &headers)?;
    Ok(Json(UserResponse {
        id: claims.sub,
        email: claims.email,
        role: claims.role,
    }))
}

async fn create_admin(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(input): Json<AdminInput>,
) -> Result<(StatusCode, Json<UserResponse>), ApiError> {
    let claims = authenticate(&state, &headers)?;
    if claims.role != Role::Owner {
        return Err(ApiError::new(
            StatusCode::FORBIDDEN,
            "OWNER access is required to create administrators.",
        ));
    }
    let email = normalize_email(&input.email)?;
    validate_password(&input.password)?;
    enforce_rate_limit(&state, &format!("admin-create:{}", claims.sub), 10).await?;
    let password_hash = hash_password(input.password).await?;
    let result = sqlx::query(
        "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'ADMIN') ON CONFLICT (email) DO NOTHING",
    )
    .bind(&email)
    .bind(password_hash)
    .execute(&state.pool)
    .await
    .map_err(|error| {
        tracing::error!(error = %error, "Admin account creation failed");
        ApiError::internal("Unable to create the admin account.")
    })?;
    if result.rows_affected() == 0 {
        return Err(ApiError::new(
            StatusCode::CONFLICT,
            "An account with this email already exists.",
        ));
    }
    Ok((
        StatusCode::CREATED,
        Json(get_user_by_email(&state.pool, &email).await?),
    ))
}

async fn draft_curriculum(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<Value>,
) -> Result<Response, ApiError> {
    let claims = require_admin(&state, &headers)?;
    enforce_rate_limit(
        &state,
        &format!("ai:{}", claims.sub),
        AI_REQUESTS_PER_MINUTE,
    )
    .await?;
    forward_ai_request(&state, "/v1/curriculum/draft", payload).await
}

async fn tutor(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<Value>,
) -> Result<Response, ApiError> {
    let claims = authenticate(&state, &headers)?;
    enforce_rate_limit(
        &state,
        &format!("ai:{}", claims.sub),
        AI_REQUESTS_PER_MINUTE,
    )
    .await?;
    forward_ai_request(&state, "/v1/tutor", payload).await
}

async fn list_drafts(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<DraftRecord>>, ApiError> {
    require_admin(&state, &headers)?;
    let rows = sqlx::query(
        "SELECT id, topic, audience, draft_json, created_at FROM curriculum_drafts ORDER BY created_at DESC LIMIT 100",
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|error| {
        tracing::error!(error = %error, "Curriculum draft lookup failed");
        ApiError::internal("Unable to load curriculum drafts.")
    })?;

    let drafts = rows
        .iter()
        .map(|row| {
            Ok(DraftRecord {
                id: row.try_get("id").map_err(ApiError::from)?,
                topic: row.try_get("topic").map_err(ApiError::from)?,
                audience: row.try_get("audience").map_err(ApiError::from)?,
                draft: row.try_get("draft_json").map_err(ApiError::from)?,
                created_at: row.try_get("created_at").map_err(ApiError::from)?,
            })
        })
        .collect::<Result<Vec<_>, ApiError>>()?;
    Ok(Json(drafts))
}

async fn save_draft(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(input): Json<DraftInput>,
) -> Result<(StatusCode, Json<DraftRecord>), ApiError> {
    let claims = require_admin(&state, &headers)?;
    let topic = input.topic.trim();
    let audience = input.audience.trim();
    if topic.len() < 3 || topic.len() > 240 || audience.len() < 2 || audience.len() > 240 {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "Topic and audience lengths are invalid.",
        ));
    }
    if !input.draft.is_object() {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "Draft must be a JSON object.",
        ));
    }

    let row = sqlx::query(
        "INSERT INTO curriculum_drafts (created_by, topic, audience, draft_json) VALUES ($1, $2, $3, $4) RETURNING id, topic, audience, draft_json, created_at",
    )
    .bind(claims.sub)
    .bind(topic)
    .bind(audience)
    .bind(&input.draft)
    .fetch_one(&state.pool)
    .await
    .map_err(|error| {
        tracing::error!(error = %error, "Curriculum draft save failed");
        ApiError::internal("Unable to save the curriculum draft.")
    })?;

    Ok((
        StatusCode::CREATED,
        Json(DraftRecord {
            id: row.try_get("id").map_err(ApiError::from)?,
            topic: row.try_get("topic").map_err(ApiError::from)?,
            audience: row.try_get("audience").map_err(ApiError::from)?,
            draft: row.try_get("draft_json").map_err(ApiError::from)?,
            created_at: row.try_get("created_at").map_err(ApiError::from)?,
        }),
    ))
}

async fn forward_ai_request(
    state: &AppState,
    path: &str,
    payload: Value,
) -> Result<Response, ApiError> {
    let url = format!("{}{}", state.ai_service_url.trim_end_matches('/'), path);
    let response = state
        .client
        .post(url)
        .header("x-service-token", &state.ai_service_token)
        .json(&payload)
        .send()
        .await
        .map_err(|error| {
            tracing::error!(error = %error, "AI service request failed");
            ApiError::new(StatusCode::BAD_GATEWAY, "AI service is unavailable.")
        })?;
    let status =
        StatusCode::from_u16(response.status().as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
    let body = response.json::<Value>().await.map_err(|error| {
        tracing::error!(error = %error, "AI service returned an invalid response");
        ApiError::new(
            StatusCode::BAD_GATEWAY,
            "AI service returned an invalid response.",
        )
    })?;
    Ok((status, Json(body)).into_response())
}

fn require_admin(state: &AppState, headers: &HeaderMap) -> Result<Claims, ApiError> {
    let claims = authenticate(state, headers)?;
    if !claims.role.can_manage_curriculum() {
        return Err(ApiError::new(
            StatusCode::FORBIDDEN,
            "OWNER or ADMIN access is required.",
        ));
    }
    Ok(claims)
}

fn authenticate(state: &AppState, headers: &HeaderMap) -> Result<Claims, ApiError> {
    let token = headers
        .get("authorization")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .ok_or_else(|| ApiError::new(StatusCode::UNAUTHORIZED, "Sign-in is required."))?;
    decode::<Claims>(
        token,
        &DecodingKey::from_secret(state.jwt_secret.as_bytes()),
        &Validation::default(),
    )
    .map(|data| data.claims)
    .map_err(|_| ApiError::new(StatusCode::UNAUTHORIZED, "Session is invalid or expired."))
}

fn create_auth_response(state: &AppState, user: UserResponse) -> Result<AuthResponse, ApiError> {
    let claims = Claims {
        sub: user.id,
        email: user.email.clone(),
        role: user.role.clone(),
        exp: (Utc::now() + Duration::hours(TOKEN_LIFETIME_HOURS)).timestamp() as usize,
    };
    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(state.jwt_secret.as_bytes()),
    )
    .map_err(|error| {
        tracing::error!(error = %error, "Session token creation failed");
        ApiError::internal("Unable to create a session.")
    })?;
    Ok(AuthResponse { token, user })
}

async fn get_user_by_email(pool: &PgPool, email: &str) -> Result<UserResponse, ApiError> {
    let row = sqlx::query("SELECT id, email, role FROM users WHERE email = $1")
        .bind(email)
        .fetch_one(pool)
        .await
        .map_err(ApiError::from)?;
    user_from_row(&row)
}

fn user_from_row(row: &sqlx::postgres::PgRow) -> Result<UserResponse, ApiError> {
    Ok(UserResponse {
        id: row.try_get("id").map_err(ApiError::from)?,
        email: row.try_get("email").map_err(ApiError::from)?,
        role: Role::from_database(&row.try_get::<String, _>("role").map_err(ApiError::from)?)?,
    })
}

fn normalize_email(email: &str) -> Result<String, ApiError> {
    let normalized = email.trim().to_lowercase();
    let mut parts = normalized.split('@');
    let local = parts.next().unwrap_or_default();
    let domain = parts.next().unwrap_or_default();
    let valid_domain = domain.split('.').all(|label| {
        !label.is_empty() && label.len() <= 63 && !label.starts_with('-') && !label.ends_with('-')
    });
    if normalized.len() > 254
        || parts.next().is_some()
        || local.is_empty()
        || local.len() > 64
        || domain.len() > 253
        || !domain.contains('.')
        || !valid_domain
        || normalized.chars().any(char::is_whitespace)
    {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "A valid email address is required.",
        ));
    }
    Ok(normalized)
}

fn validate_password(password: &str) -> Result<(), ApiError> {
    if password.len() < 12 || password.len() > 128 {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "Password must be between 12 and 128 characters.",
        ));
    }
    Ok(())
}

async fn hash_password(password: String) -> Result<String, ApiError> {
    tokio::task::spawn_blocking(move || {
        let salt = SaltString::generate(&mut OsRng);
        Argon2::default()
            .hash_password(password.as_bytes(), &salt)
            .map(|hash| hash.to_string())
            .map_err(|error| {
                tracing::error!(error = %error, "Password hashing failed");
                ApiError::internal("Unable to secure the password.")
            })
    })
    .await
    .map_err(|error| {
        tracing::error!(error = %error, "Password hashing task failed");
        ApiError::internal("Unable to secure the password.")
    })?
}

async fn verify_password(password: String, encoded_hash: String) -> Result<bool, ApiError> {
    tokio::task::spawn_blocking(move || {
        let parsed = PasswordHash::new(&encoded_hash).map_err(|error| {
            tracing::error!(error = %error, "Stored password hash is invalid");
            ApiError::internal("Unable to verify the password.")
        })?;
        Ok(Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok())
    })
    .await
    .map_err(|error| {
        tracing::error!(error = %error, "Password verification task failed");
        ApiError::internal("Unable to verify the password.")
    })?
}

async fn enforce_rate_limit(
    state: &AppState,
    key: &str,
    max_requests: usize,
) -> Result<(), ApiError> {
    let now = Instant::now();
    let window = StdDuration::from_secs(60);
    let mut limits = state.rate_limits.lock().await;
    let requests = limits.entry(key.to_string()).or_default();
    while requests
        .front()
        .is_some_and(|request_time| now.duration_since(*request_time) >= window)
    {
        requests.pop_front();
    }
    if requests.len() >= max_requests {
        return Err(ApiError::new(
            StatusCode::TOO_MANY_REQUESTS,
            "Request limit reached. Try again in a minute.",
        ));
    }
    requests.push_back(now);
    if limits.len() > 10_000 {
        limits.retain(|_, bucket| {
            bucket
                .back()
                .is_some_and(|request_time| now.duration_since(*request_time) < window)
        });
    }
    Ok(())
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    left.len() == right.len() && bool::from(left.ct_eq(right))
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        tracing::error!(error = %error, "Database query failed");
        Self::internal("A database operation failed.")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_owner_and_admin_can_manage_curriculum() {
        assert!(Role::Owner.can_manage_curriculum());
        assert!(Role::Admin.can_manage_curriculum());
        assert!(!Role::Student.can_manage_curriculum());
    }

    #[test]
    fn email_normalization_and_validation() {
        assert_eq!(
            normalize_email("  Admin@Example.com ").unwrap(),
            "admin@example.com"
        );
        assert!(normalize_email("not-an-email").is_err());
        assert!(normalize_email("a@b@c.com").is_err());
    }

    #[test]
    fn password_length_policy() {
        assert!(validate_password("long-enough-password").is_ok());
        assert!(validate_password("short").is_err());
        assert!(validate_password(&"x".repeat(129)).is_err());
    }

    #[test]
    fn signup_code_comparison_requires_exact_match() {
        assert!(constant_time_eq(
            b"shared-signup-code",
            b"shared-signup-code"
        ));
        assert!(!constant_time_eq(
            b"shared-signup-code",
            b"other-signup-code"
        ));
        assert!(!constant_time_eq(b"short", b"longer"));
    }
}
