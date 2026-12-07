import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import dotenv from 'dotenv';
import JSZip from 'jszip';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const WORKSPACE_DIR = path.resolve(ROOT_DIR, '.npp-workspace');

function ensureWorkspaceSeed() {
  if (!fs.existsSync(WORKSPACE_DIR)) {
    fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(WORKSPACE_DIR, 'README.md'),
      `# Notepad++ for Android\n\nWelcome to Notepad++ Android Edition.\n\n- Multi-tab & Split View (View 1 | View 2)\n- 30+ syntax languages via CodeMirror 6\n- Find, Replace, Regex, Find in Files, Mark & Bookmarks\n- Macros (Record, Playback, Run N Times)\n- Column/Block Editor, Line Operations, Case & Blank Ops\n- Encoding (UTF-8, UTF-8-BOM, UTF-16, ANSI) & EOL (CRLF/LF/CR)\n- Compare/Diff, JSON/XML Tools, Hex Viewer, Base64/Hash Tools\n`,
      'utf-8'
    );
    fs.writeFileSync(
      path.join(WORKSPACE_DIR, 'main.cpp'),
      `// Notepad++ Sample C++ Source\n#include <iostream>\n#include <vector>\n#include <string>\n\nclass ScintillaBuffer {\npublic:\n    explicit ScintillaBuffer(std::string name) : title_(std::move(name)) {}\n\n    void appendLine(const std::string& line) {\n        lines_.push_back(line);\n    }\n\n    std::size_t lineCount() const noexcept {\n        return lines_.size();\n    }\n\nprivate:\n    std::string title_;\n    std::vector<std::string> lines_;\n};\n\nint main() {\n    ScintillaBuffer doc("change.log");\n    doc.appendLine("Ready for Android APK");\n    std::cout << "Lines: " << doc.lineCount() << "\\n";\n    return 0;\n}\n`,
      'utf-8'
    );
    fs.writeFileSync(
      path.join(WORKSPACE_DIR, 'config.json'),
      JSON.stringify(
        {
          appId: 'org.notepadplusplus.android',
          appName: 'Notepad++',
          version: '8.7.5',
          editor: {
            tabSize: 4,
            insertSpaces: true,
            wordWrap: false,
            encoding: 'UTF-8',
            eol: 'CRLF',
          },
        },
        null,
        2
      ),
      'utf-8'
    );
  }
}

function addDirToZip(zip: JSZip, dirPath: string, zipBase: string, ignoreDirs: Set<string>) {
  if (!fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (ignoreDirs.has(entry.name)) continue;
    const fullPath = path.join(dirPath, entry.name);
    const relZipPath = zipBase ? `${zipBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      addDirToZip(zip, fullPath, relZipPath, ignoreDirs);
    } else if (entry.isFile()) {
      zip.file(relZipPath, fs.readFileSync(fullPath));
    }
  }
}

async function startServer() {
  ensureWorkspaceSeed();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'Notepad++ for Android', version: '8.7.5' });
  });

  app.get('/api/workspace', (_req, res) => {
    try {
      ensureWorkspaceSeed();
      const files = fs
        .readdirSync(WORKSPACE_DIR, { withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => {
          const full = path.join(WORKSPACE_DIR, d.name);
          const content = fs.readFileSync(full, 'utf-8');
          const stat = fs.statSync(full);
          return {
            name: d.name,
            path: `/workspace/${d.name}`,
            content,
            size: stat.size,
            updatedAt: stat.mtimeMs,
          };
        });
      res.json({ files });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Workspace read failed' });
    }
  });

  app.post('/api/workspace/save', (req, res) => {
    try {
      const { name, content } = req.body as { name?: string; content?: string };
      if (!name || typeof content !== 'string') {
        return res.status(400).json({ error: 'Invalid file payload' });
      }
      const safeName = path.basename(name).replace(/[/\\]/g, '_');
      if (!safeName) return res.status(400).json({ error: 'Invalid filename' });
      ensureWorkspaceSeed();
      fs.writeFileSync(path.join(WORKSPACE_DIR, safeName), content, 'utf-8');
      return res.json({ ok: true, name: safeName });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Workspace save failed' });
    }
  });

  app.get('/api/android/project-info', (_req, res) => {
    const androidDir = path.join(ROOT_DIR, 'android');
    const manifestExists = fs.existsSync(path.join(androidDir, 'app/src/main/AndroidManifest.xml'));
    const gradleExists = fs.existsSync(path.join(androidDir, 'app/build.gradle'));
    const gradlewExists = fs.existsSync(path.join(androidDir, 'gradlew'));
    const workflowExists = fs.existsSync(path.join(ROOT_DIR, '.github/workflows/build-apk.yml'));
    res.json({
      appId: 'org.notepadplusplus.android',
      appName: 'Notepad++',
      versionName: '8.7.5',
      minSdkVersion: 26,
      targetSdkVersion: 37,
      capacitorConfigured: fs.existsSync(path.join(ROOT_DIR, 'capacitor.config.ts')),
      androidProjectReady: manifestExists && gradleExists && gradlewExists,
      githubActionsWorkflowReady: workflowExists,
      buildCommands: [
        'npm install',
        'npm run build',
        'npx cap sync android',
        'cd android && ./gradlew assembleDebug',
      ],
      apkOutputPath: 'android/app/build/outputs/apk/debug/app-debug.apk',
    });
  });

  app.get('/api/android/download-project', async (_req, res) => {
    try {
      const zip = new JSZip();
      const ignore = new Set(['node_modules', '.git', 'dist', '.npp-workspace', 'build', '.gradle']);
      addDirToZip(zip, path.join(ROOT_DIR, 'android'), 'android', ignore);
      addDirToZip(zip, path.join(ROOT_DIR, 'src'), 'src', ignore);
      addDirToZip(zip, path.join(ROOT_DIR, 'public'), 'public', ignore);
      addDirToZip(zip, path.join(ROOT_DIR, '.github'), '.github', ignore);

      for (const file of ['package.json', 'capacitor.config.ts', 'vite.config.ts', 'tsconfig.json', 'index.html', 'server.ts']) {
        const full = path.join(ROOT_DIR, file);
        if (fs.existsSync(full)) {
          zip.file(file, fs.readFileSync(full));
        }
      }

      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="notepad-plus-plus-android-apk-project.zip"');
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to bundle Android project' });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
      plugins: disableHmr
        ? [
            {
              name: 'disable-hmr-client-ws',
              enforce: 'post',
              transform(code, id) {
                if (id.includes('vite/dist/client/client.mjs')) {
                  const startMarker = 'const transport = normalizeModuleRunnerTransport((() => {';
                  const endMarker = '})());';
                  const startIdx = code.indexOf(startMarker);
                  const endIdx = startIdx !== -1 ? code.indexOf(endMarker, startIdx) : -1;
                  if (startIdx !== -1 && endIdx !== -1) {
                    return (
                      code.slice(0, startIdx) +
                      'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });' +
                      code.slice(endIdx + endMarker.length)
                    );
                  }
                }
                return null;
              },
            },
          ]
        : [],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        return next();
      }
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Notepad++ for Android listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
