# OpenTofu skeleton for GestiaPH (ADR-033). Provider: DigitalOcean (main), Cloudflare (edge, DNS, tunnel).
# Pinned to the latest stable versions in the OpenTofu registry on 2026-12-11. Re-verify at adoption.
# Nothing here is applied: the cloud account, billing and budget are Julio's decision (ADR-033).
terraform {
  # OpenTofu v1.13.2 is the latest stable release verified on 2026-12-10 (github.com/opentofu/opentofu releases).
  required_version = ">= 1.13.2, < 2.0.0"

  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "2.111.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.30.0"
    }
  }

  # Remote state backend: DigitalOcean Spaces (S3-compatible), encrypted, with locking.
  # Commented on purpose: the Space does not exist yet and no credentials may be committed.
  # Credentials come from the environment of whoever applies (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY
  # set to the Spaces key pair). Endpoint and bucket are supplied at `tofu init -backend-config=...`.
  # backend "s3" {
  #   key                         = "gestiaph/<env>/terraform.tfstate"
  #   region                      = "us-east-1"                 # ignored by Spaces, required by the backend
  #   skip_credentials_validation = true
  #   skip_requesting_account_id  = true
  #   skip_metadata_api_check     = true
  #   skip_region_validation      = true
  #   skip_s3_checksum            = true
  #   use_lockfile                = true
  # }
}

provider "digitalocean" {
  # Reads DIGITALOCEAN_TOKEN from the environment. Never set a token in this file.
}

provider "cloudflare" {
  # Reads CLOUDFLARE_API_TOKEN from the environment. Never set a token in this file.
}
