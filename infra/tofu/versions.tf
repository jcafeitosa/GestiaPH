# OpenTofu skeleton for GestiaPH (ADR-033, I0). Provisional: the provider and region are not decided yet.
# No provider is configured here and nothing in this directory can be applied without a provider decision.
terraform {
  # OpenTofu v1.13.2 is the latest stable release verified on 2026-12-10 (github.com/opentofu/opentofu releases).
  required_version = ">= 1.13.2, < 2.0.0"

  # Providers go here only after ADR-033 is accepted and the cloud provider is chosen (Julio's decision).
  # Example shape, intentionally empty:
  # required_providers {
  #   google = {
  #     source  = "hashicorp/google"
  #     version = "x.y.z" # pin the latest stable from the provider's official docs at adoption time
  #   }
  # }
  required_providers {}

  # Remote state backend (encrypted, with locking). Commented on purpose: the provider is not decided, and the bucket or
  # equivalent does not exist yet. Shape only, to be replaced by the chosen provider's backend:
  # backend "<provider-backend>" {
  #   # encrypted at rest, locking enabled, bucket/container name and prefix defined in ADR-033 follow-up
  # }
}
