// Docs pages, in sidebar order. tests/docs-routes.test.mjs keeps this in step with content/docs/.
export const DOCS = [
  '/docs',
  '/docs/install',
  '/docs/proxmox',
  '/docs/admin',
  '/docs/first-server',
  '/docs/projects',
  '/docs/servers',
  '/docs/rescue',
  '/docs/protection',
  '/docs/volumes',
  '/docs/snapshots',
  '/docs/backups',
  '/docs/firewalls',
  '/docs/networks',
  '/docs/primary-ips',
  '/docs/floating-ips',
  '/docs/alerts',
  '/docs/placement-groups',
  '/docs/apps',
  '/docs/configuration',
  '/docs/email',
  '/docs/sign-in',
  '/docs/upgrade',
  '/docs/proxmox-reference',
  '/docs/rescue-operations',
  '/docs/audit-log',
  '/docs/webhooks',
  '/docs/moving-servers',
  '/docs/cli',
  '/docs/terraform',
  '/docs/sdk',
  '/docs/api',
  '/docs/troubleshooting'
]

// API reference pages, in sidebar order. segment is the first part of the API path, guide the page that explains it.
export const API_RESOURCES = [
  { slug: 'locations', segment: 'locations', title: 'Locations', guide: '/docs/admin' },
  { slug: 'server-types', segment: 'server_types', title: 'Server types', guide: '/docs/admin' },
  { slug: 'images', segment: 'images', title: 'Images', guide: '/docs/admin' },
  { slug: 'ssh-keys', segment: 'ssh_keys', title: 'SSH keys', guide: '/docs/projects' },
  { slug: 'servers', segment: 'servers', title: 'Servers', guide: '/docs/servers' },
  { slug: 'placement-groups', segment: 'placement_groups', title: 'Placement groups', guide: '/docs/placement-groups' },
  { slug: 'volumes', segment: 'volumes', title: 'Volumes', guide: '/docs/volumes' },
  { slug: 'snapshots', segment: 'snapshots', title: 'Snapshots', guide: '/docs/snapshots' },
  { slug: 'firewalls', segment: 'firewalls', title: 'Firewalls', guide: '/docs/firewalls' },
  { slug: 'networks', segment: 'networks', title: 'Private networks', guide: '/docs/networks' },
  { slug: 'primary-ips', segment: 'primary_ips', title: 'Primary IPs', guide: '/docs/primary-ips' },
  { slug: 'floating-ips', segment: 'floating_ips', title: 'Floating IPs', guide: '/docs/floating-ips' },
  { slug: 'alerts', segment: 'alerts', title: 'Alerts', guide: '/docs/alerts' },
  { slug: 'alert-incidents', segment: 'alert_incidents', title: 'Alert history', guide: '/docs/alerts' },
  { slug: 'actions', segment: 'actions', title: 'Actions', guide: '/docs/api' }
]

export const API_ROUTES = API_RESOURCES.map(r => `/docs/api/${r.slug}`)

export const ROUTES = ['/', '/features', '/homelab', '/resellers', '/roadmap', '/open-source', '/privacy', ...DOCS, ...API_ROUTES]

// Short links: prerendered as redirect pages, kept out of the sitemap and page checks. nginx answers them with a 302.
// /discord: permanent Discord invite (never expires), lands in #welcome.
export const REDIRECTS = { '/discord': 'https://discord.gg/YjTQKHn8Hs' }

// Pages that moved: nginx answers them with a 301 to the new path.
export const MOVED = { '/install': '/docs/install' }
