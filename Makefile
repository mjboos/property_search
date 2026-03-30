PROPERTIES_DIR ?= ~/Documents/mbprivate/Properties
SCRIPTS_DIR = $(shell dirname $(realpath $(firstword $(MAKEFILE_LIST))))/scripts
PROJECT_DIR = $(shell dirname $(realpath $(firstword $(MAKEFILE_LIST))))

# Local (uses data/properties.json)
push:
	npx tsx $(SCRIPTS_DIR)/push.ts $(PROPERTIES_DIR)

push-dry:
	npx tsx $(SCRIPTS_DIR)/push.ts $(PROPERTIES_DIR) --dry-run

pull:
	npx tsx $(SCRIPTS_DIR)/pull.ts $(PROPERTIES_DIR)

pull-dry:
	npx tsx $(SCRIPTS_DIR)/pull.ts $(PROPERTIES_DIR) --dry-run

# Production (uses Vercel Blob via .env.prod)
push-prod:
	npx tsx $(SCRIPTS_DIR)/push.ts $(PROPERTIES_DIR) --env $(PROJECT_DIR)/.env.prod

push-prod-dry:
	npx tsx $(SCRIPTS_DIR)/push.ts $(PROPERTIES_DIR) --env $(PROJECT_DIR)/.env.prod --dry-run

pull-prod:
	npx tsx $(SCRIPTS_DIR)/pull.ts $(PROPERTIES_DIR) --env $(PROJECT_DIR)/.env.prod

pull-prod-dry:
	npx tsx $(SCRIPTS_DIR)/pull.ts $(PROPERTIES_DIR) --env $(PROJECT_DIR)/.env.prod --dry-run

dev:
	npm run dev

.PHONY: push push-dry pull pull-dry push-prod push-prod-dry pull-prod pull-prod-dry dev
