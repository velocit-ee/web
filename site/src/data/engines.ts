/**
 * Engine facts for the site.
 *
 * MIRRORS `engines.json` in velocit-ee/core, which is the canonical source of
 * truth and is enforced across the READMEs and the docs site by
 * `tools/render_engine_status.py`. That renderer only rewrites marked regions
 * in Markdown, so it cannot reach an Astro site; this file is the site-side
 * mirror, and it exists so that status lives in exactly one place *here*
 * rather than being retyped on six pages, which is how the site ended up
 * claiming "Stable" long after that stopped being true.
 *
 * When engines.json changes, change this file in the same PR.
 * Last synced: 2026-08-31 (VME alpha, VNE alpha, VSE/VLE planned).
 */

export type Status = "Planned" | "Alpha" | "Beta" | "Stable";

export interface Engine {
  slug: string;
  name: string;
  role: string;
  phase: number;
  status: Status;
  version: string;
  short: string;
  /** What the engine does today, stated without forward-looking language. */
  today: string;
  /** Honest note on test coverage, shown on the engine's own page. */
  tested?: string;
  untested?: string;
  backends?: { slug: string; status: string; summary: string }[];
}

export const engines: Engine[] = [
  {
    slug: "vme",
    name: "Velocitee Metal Provisioning Engine",
    role: "provision",
    phase: 1,
    status: "Alpha",
    version: "0.1.0",
    short:
      "PXE boot and unattended OS install for bare metal — Proxmox VE or Ubuntu Server.",
    today:
      "Boots a target over PXE, streams the OS image across the provisioning network, runs an unattended install, and shuts the target down when it finishes. Writes a handoff manifest describing what it built.",
    tested:
      "OS image registry and checksum handling, preflight checks, manifest construction and validation, backend selection.",
    untested:
      "Most of the command surface — the boot orchestration, initrd patching and install monitoring — and the interactive setup wizard. Those paths drive Docker, PXE and real hardware, and are exercised by hand rather than in CI.",
    backends: [
      { slug: "builtin", status: "Default", summary: "Containerised seed stack on the local machine: dnsmasq, nginx, iPXE, cloud-init. No external services." },
      { slug: "maas",    status: "Optional", summary: "Hands provisioning to an existing Canonical MAAS region+rack over its REST API." },
    ],
  },
  {
    slug: "vne",
    name: "Velocitee Network Configuration Engine",
    role: "network",
    phase: 2,
    status: "Alpha",
    version: "0.1.0",
    short:
      "OPNsense on Proxmox, plus VLANs, DHCP, DNS and a baseline firewall — or read-only discovery of a network you already have.",
    today:
      "Two paths from one CLI. “vne deploy” provisions OPNsense as a VM on Proxmox and configures the network, refusing to write its manifest unless a verification gate passes. “vne join” discovers an existing network, identifies the gateway and records what it found — read-only end to end.",
    tested:
      "Config parsing and validation, OPNsense XML generation, the OpenTofu renderer's output, the pipeline state machine, the OPNsense and Proxmox REST clients, the verification gate, and both the deploy refusal paths and the full join flow.",
    untested:
      "The execution path of “velocitee-native” — the default backend’s live calls against a real Proxmox and a real OPNsense.",
    backends: [
      { slug: "velocitee-native", status: "Default",     summary: "Pure Python against the Proxmox and OPNsense REST APIs. Owns its own state file." },
      { slug: "opentofu+ansible", status: "Implemented", summary: "OpenTofu creates the VM, Ansible configures the network, with a hard phase gate between them." },
    ],
  },
  {
    slug: "vse",
    name: "Velocitee Services Configuration Engine",
    role: "services",
    phase: 3,
    status: "Planned",
    version: "0.0.0",
    short: "Containerised service deployment onto the configured network.",
    today:
      "Not started. There is no VSE code in the repository — this is a design intent, described here so the pipeline diagram is not mistaken for shipped software.",
  },
  {
    slug: "vle",
    name: "Velocitee Lifecycle Engine",
    role: "lifecycle",
    phase: 4,
    status: "Planned",
    version: "0.0.0",
    short: "Monitoring, drift detection, generated documentation, single-command repair.",
    today:
      "Not started. Design work begins once VSE has enough real-world mileage to show what actually drifts.",
  },
];

export const byslug = (slug: string): Engine =>
  engines.find((e) => e.slug === slug)!;

/** Chip class for a maturity status. Keeps the mapping in one place. */
export function chipClass(status: Status): string {
  if (status === "Planned") return "chip chip-planned";
  if (status === "Stable" || status === "Beta") return "chip chip-ok";
  return "chip chip-alpha";
}

/** Test-suite facts, synced with `python -m pytest --cov` in velocit-ee/core. */
export const suite = {
  tests: 356,
  coverage: 63,
  lastRun: "2026-08-31",
};
