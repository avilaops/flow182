import { NextRequest, NextResponse } from 'next/server';
import { pluginLoader } from '@/core/ai/plugin-loader';
import { getSessionUser } from '@/modules/auth/session';

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const plugins = pluginLoader.list();

    return NextResponse.json({
      plugins: plugins.map((plugin) => ({
        name: plugin.name,
        version: plugin.version,
        description: plugin.metadata?.description,
        tags: plugin.metadata?.tags,
        priority: plugin.metadata?.priority,
        configRequired: plugin.metadata?.configRequired,
      })),
      count: plugins.length,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { action, plugin } = await request.json();

    switch (action) {
      case 'load-all':
        const count = await pluginLoader.loadAll();
        return NextResponse.json({ 
          success: true, 
          message: `Loaded ${count} plugins`,
          count,
        });

      case 'unload':
        const success = pluginLoader.unload(plugin);
        return NextResponse.json({ 
          success, 
          message: success ? `Unloaded ${plugin}` : `Plugin not found: ${plugin}`,
        });

      case 'reload':
        const reloaded = pluginLoader.reload(plugin);
        return NextResponse.json({ 
          success: reloaded, 
          message: reloaded ? `Reloaded ${plugin}` : `Plugin not found: ${plugin}`,
        });

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const plugin = searchParams.get('plugin');

    if (!plugin) {
      return NextResponse.json({ error: 'Plugin name required' }, { status: 400 });
    }

    const success = pluginLoader.unload(plugin);

    return NextResponse.json({ 
      success, 
      message: success ? `Unloaded ${plugin}` : `Plugin not found: ${plugin}`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
