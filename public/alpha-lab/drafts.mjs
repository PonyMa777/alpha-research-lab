export function nullableText(value, limit = 10000) {
  const text = typeof value === 'string' ? value.trim().slice(0, limit) : '';
  return text || null;
}

export function makeResearchDraft(fields, context = {}) {
  const now = context.now || new Date().toISOString();
  const mode = ['undecided', 'none', 'custom'].includes(fields.riskMode) ? fields.riskMode : 'undecided';
  return {
    schema_version: 1,
    id: context.id || `draft-${globalThis.crypto?.randomUUID?.() || Date.now()}`,
    status: 'research_draft',
    execution_ready: false,
    title: nullableText(fields.title, 200),
    hypothesis: nullableText(fields.hypothesis),
    research_question: nullableText(fields.researchQuestion, 5000),
    market_or_instruments: nullableText(fields.universe, 1000),
    data_frequency: nullableText(fields.frequency, 200),
    research_period: nullableText(fields.period, 200),
    entry_rule: nullableText(fields.entry, 3000),
    exit_rule: nullableText(fields.exit, 3000),
    position_sizing: nullableText(fields.sizing, 1000),
    signal_and_execution_timing: nullableText(fields.execution, 1000),
    cost_assumptions: nullableText(fields.costs, 1000),
    drawdown_policy: {mode, rule: mode === 'custom' ? nullableText(fields.riskRule, 2000) : null},
    source: context.source || null,
    created_at: context.created_at || now,
    updated_at: now
  };
}

export function matchesCard(card, query, category) {
  if (category !== 'all' && card.category.id !== category) return false;
  const text = JSON.stringify(card).toLocaleLowerCase();
  return query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean).every(word => text.includes(word));
}
