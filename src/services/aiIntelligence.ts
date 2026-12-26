import { DomainCategory } from '../types';

/**
 * Expands search intent for queries like "to-do list apps", "ai chatbot", etc.
 */
export function expandSearchIntent(query: string): string[] {
  const q = query.toLowerCase().trim();
  const keywords = new Set<string>();
  keywords.add(q);

  if (q.includes('todo') || q.includes('to-do') || q.includes('task') || q.includes('kanban')) {
    ['productivity', 'task manager', 'kanban board', 'habit tracker', 'note taking', 'planner', 'workflow', 'time tracker'].forEach(k => keywords.add(k));
  } else if (q.includes('ai') || q.includes('bot') || q.includes('llm') || q.includes('gpt')) {
    ['machine learning', 'chatbot', 'nlp', 'openai', 'gemini', 'rag', 'vector search', 'prompt', 'agent'].forEach(k => keywords.add(k));
  } else if (q.includes('fintech') || q.includes('bank') || q.includes('crypto') || q.includes('trading') || q.includes('expense')) {
    ['finance', 'payments', 'budget', 'trading bot', 'investment', 'ledger', 'plaid', 'blockchain'].forEach(k => keywords.add(k));
  } else if (q.includes('portfolio') || q.includes('resume') || q.includes('website')) {
    ['developer portfolio', 'personal site', 'landing page', 'starter kit', 'bio link', 'resume builder'].forEach(k => keywords.add(k));
  } else if (q.includes('security') || q.includes('auth') || q.includes('crypto')) {
    ['cybersecurity', 'vulnerability scanner', 'zero trust', 'oauth', 'encryption', 'firewall'].forEach(k => keywords.add(k));
  }

  return Array.from(keywords);
}

/**
 * Derives Domain Category based on repository topics, name, and description
 */
export function classifyDomain(name: string, desc: string, topics: string[]): DomainCategory {
  const combined = `${name} ${desc} ${topics.join(' ')}`.toLowerCase();

  if (combined.includes('ai') || combined.includes('learning') || combined.includes('gpt') || combined.includes('llm') || combined.includes('model')) {
    return 'AI & Machine Learning';
  }
  if (combined.includes('fintech') || combined.includes('pay') || combined.includes('crypto') || combined.includes('trade') || combined.includes('bank') || combined.includes('expense') || combined.includes('finance')) {
    return 'Fintech & Payments';
  }
  if (combined.includes('todo') || combined.includes('task') || combined.includes('kanban') || combined.includes('note') || combined.includes('productivity') || combined.includes('habit')) {
    return 'Productivity & Tools';
  }
  if (combined.includes('health') || combined.includes('med') || combined.includes('fitness') || combined.includes('workout') || combined.includes('doctor')) {
    return 'Health & Fitness';
  }
  if (combined.includes('security') || combined.includes('auth') || combined.includes('vulnerability') || combined.includes('proxy') || combined.includes('firewall')) {
    return 'Cybersecurity';
  }
  if (combined.includes('action') || combined.includes('cli') || combined.includes('tool') || combined.includes('compiler') || combined.includes('linter') || combined.includes('dev')) {
    return 'Developer Tools & Infra';
  }
  if (combined.includes('learn') || combined.includes('course') || combined.includes('quiz') || combined.includes('flashcard') || combined.includes('edtech')) {
    return 'EdTech & Learning';
  }
  if (combined.includes('shop') || combined.includes('store') || combined.includes('cart') || combined.includes('commerce')) {
    return 'E-Commerce & Retail';
  }

  return 'SaaS & Web Apps';
}
