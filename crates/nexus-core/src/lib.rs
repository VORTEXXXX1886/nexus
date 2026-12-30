//! nexus-core — Rust mirror of the NEXUS TypeScript contracts.
//!
//! STATUS: skeleton only. This crate defines the core domain types so
//! the native runtime (roadmap phase 1) starts from the same shapes
//! as `packages/*`. It has not been compiled in the environment where
//! it was authored (no Rust toolchain was available); CI or a local
//! `cargo build` is the first real check. Do not treat this file as
//! evidence that the Rust runtime exists yet.

/// Whether a model provider runs in the cloud, locally, or is a mock.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProviderKind {
    Cloud,
    Local,
    Mock,
}

/// Routing constraint chosen by the user.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RoutingMode {
    LocalOnly,
    CloudOnly,
    Hybrid,
}

/// A model offered by a provider.
#[derive(Debug, Clone)]
pub struct ModelInfo {
    pub id: String,
    pub capabilities: Vec<String>,
    pub cost_per_1k_tokens_usd: Option<f64>,
    pub context_window: Option<u32>,
}

/// A specialised agent definition.
#[derive(Debug, Clone)]
pub struct AgentDefinition {
    pub id: String,
    pub role: String,
    pub capabilities: Vec<String>,
    pub system_prompt: Option<String>,
}

/// Outcome of a claim checked against evidence. A correct decline is
/// never counted as a success (mirrors @nexus/verification).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ClaimOutcome {
    Supported,
    Unsupported,
    Declined,
}

/// Record kinds stored in the Project Brain.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RecordKind {
    Note,
    Decision,
    Execution,
    Benchmark,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn provider_kinds_are_distinct() {
        assert_ne!(ProviderKind::Cloud, ProviderKind::Local);
        assert_ne!(ClaimOutcome::Declined, ClaimOutcome::Supported);
    }
}
