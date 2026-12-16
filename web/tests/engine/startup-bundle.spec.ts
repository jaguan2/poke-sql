import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

function imports(file: string): string[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  return source.statements.flatMap(statement => {
    const specifier = ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement) ? statement.moduleSpecifier : undefined;
    return specifier && ts.isStringLiteral(specifier) && specifier.text.startsWith('.')
      ? [path.resolve(path.dirname(file), specifier.text)] : [];
  });
}
function initialBytes(entry: string): number {
  const seen = new Set<string>();
  const visit = (file: string) => {
    file = path.resolve(file);
    if (seen.has(file)) return;
    seen.add(file);
    for (const dependency of imports(file)) visit(dependency);
  };
  visit(entry);
  return [...seen].reduce((bytes, file) => bytes + statSync(file).size, 0);
}

test('the production entry and SQL bootstrap remain within startup size budgets', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const entry = /<script\b[^>]*\bsrc="([^"]+\.js)"/.exec(html)?.[1];
  expect(entry).toMatch(/^\.\/assets\/index-/);
  // Real emitted bytes: adding an eager editor/screen or game grader breaks this.
  expect(initialBytes(path.join('dist', entry!))).toBeLessThan(500_000);
  const workers = readdirSync('dist/assets').filter(name => /^worker-(?!shared-)[^/]+\.js$/.test(name));
  expect(workers).toHaveLength(1);
  expect(initialBytes(path.join('dist/assets', workers[0]))).toBeLessThan(80_000);
  const entries = new Set([path.resolve('dist', entry!), path.resolve('dist/assets', workers[0])]);
  for (const file of readdirSync('dist/assets').filter(name => name.endsWith('.js'))) {
    // Re-importing a bootstrap module can reinstall its message handler or root.
    expect(imports(path.join('dist/assets', file)).filter(dependency => entries.has(dependency)), file).toEqual([]);
  }
});
