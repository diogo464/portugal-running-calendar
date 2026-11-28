default:
    just --list

stop:
    demon stop dev

dev:
    demon stop dev
    demon run dev npm run dev

logs:
    demon cat dev

tail:
    demon tail -f dev

lint:
    npm run lint

build-static:
    # npm's prebuild step generates the data exactly once.
    NEXT_PUBLIC_BUILD_TIMESTAMP="$(date -Iseconds)" npm run build

build-image:
    #!/usr/bin/env bash
    set -euo pipefail
    image="cr.d464.sh/portugal-running-calendar"
    date_tag="$(date +%F)"
    datetime_tag="$(date +%F-%H%M%S)"
    
    docker build -f Containerfile \
        -t "${image}:latest" \
        -t "${image}:${date_tag}" \
        -t "${image}:${datetime_tag}" \
        .
    docker push "${image}:latest"
    docker push "${image}:${date_tag}"
    docker push "${image}:${datetime_tag}"

update-data:
    #!/usr/bin/env bash
    set -euo pipefail
    if [[ -n "${PORTUGAL_RUNNING_SYNC_COMMIT:-}" ]]; then
        test "$(git -C portugal-running-data rev-parse HEAD)" = "$PORTUGAL_RUNNING_SYNC_COMMIT"
    else
        git -C portugal-running-data pull --ff-only origin main
    fi
    git add -- portugal-running-data
    if ! git diff --cached --quiet; then
        git commit -m "updated portugal-running-data submodule"
    fi

test-data:
    ./node_modules/.bin/tsx --test scripts/html-event.test.ts

build: update-data test-data build-static build-image
    git push

ci: build
    ssh -o BatchMode=yes diogo464@prod podman run -d --restart=always -p 42157:80 --pull=always --name portugal-running-calendar --replace cr.d464.sh/portugal-running-calendar:latest
