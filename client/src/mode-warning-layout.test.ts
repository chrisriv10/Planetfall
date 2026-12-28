/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { parse } from 'postcss';
import { describe, expect, it } from 'vitest';

const sheet = parse(readFileSync(new URL('./mode-warning.css', import.meta.url), 'utf8'));
function declarations(selector: string, media?: string): Record<string, string> {
  const result: Record<string, string> = {};
  sheet.walkRules(rule => {
    const query = rule.parent?.type === 'atrule' ? rule.parent.params : undefined;
    if (!rule.selectors.includes(selector) || query !== media) return;
    rule.walkDecls(decl => { result[decl.prop] = decl.value; });
  });
  return result;
}

// Presentation contracts; actual text fit and home-panel bounds are browser QA.
describe('compact mode warning presentation', () => {
  it('leaves the preview and main actions available with no modal overlay',()=>{
    expect(declarations('#mode-warning')).toMatchObject({position:'absolute','pointer-events':'none'});
    expect(declarations('#mode-warning')['backdrop-filter']).toBeUndefined();
    expect(declarations('#mode-warning[hidden]').display).toBe('none');
  });
  it('reserves a wrapping row on narrow screens and never animates',()=>{
    expect(declarations('#mode-warning','(max-width: 820px)')).toMatchObject({position:'static','flex-wrap':'wrap'});
    expect(declarations('#mode-warning-title')['overflow-wrap']).toBe('anywhere');
    expect(declarations('#mode-warning').animation).toBeUndefined();
    expect(declarations('#mode-warning').transition).toBeUndefined();
  });
});
