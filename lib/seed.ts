import { Application } from './models';

/**
 * Seed the registry with VIHI's currently hosted applications on first run.
 * Everything here is editable/removable from the UI afterwards.
 */
export async function seedDefaultApplications(): Promise<void> {
  const count = await Application.estimatedDocumentCount();
  if (count > 0) return;

  await Application.insertMany([
    {
      name: 'UniHub',
      url: 'https://unihub.lk',
      type: 'webapp',
      environment: 'production',
      description: 'UniHub platform (unihub.lk)',
      tags: ['production', 'public'],
    },
    {
      name: 'Delmage Broker Management System',
      url: 'http://139.59.248.175/auth/login',
      type: 'webapp',
      environment: 'production',
      client: 'Delmage',
      description: 'Broker management system hosted on DigitalOcean droplet',
      tags: ['production', 'client'],
    },
    {
      name: 'VIHI IT Solutions Website',
      url: 'https://vihiitsolutions.com/',
      type: 'website',
      environment: 'production',
      description: 'Company website',
      tags: ['production', 'public'],
    },
    {
      name: 'VIHI HRM (Frontend)',
      url: 'https://vihi-hrm-core.pages.dev/',
      type: 'webapp',
      environment: 'production',
      description: 'HRM system frontend on Cloudflare Pages',
      tags: ['production', 'internal', 'hrm'],
    },
    {
      name: 'VIHI HRM API',
      url: (process.env.HRM_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '') + '/health',
      type: 'api',
      environment: 'production',
      description: 'HRM backend API (Express + MongoDB)',
      tags: ['production', 'internal', 'hrm', 'api'],
    },
  ]);
}
