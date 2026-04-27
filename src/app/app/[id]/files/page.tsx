import { redirect, notFound } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { getProject, listFiles } from '@/modules/projects';
import ProjectFilesClient from './ProjectFilesClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function ProjectFilesPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getSessionUser();
  if (!user) redirect('/signin');

  const id = Number(params.id);
  if (!Number.isFinite(id) || id <= 0) notFound();

  const project = await getProject(user.id, id);
  if (!project) notFound();

  const rows = await listFiles(id);
  const initialFiles = rows.map((r) => ({
    id: r.id,
    path: r.path,
    language: r.language,
  }));

  return (
    <ProjectFilesClient
      projectId={id}
      projectName={project.name}
      initialFiles={initialFiles}
    />
  );
}
