const faqs = [
  {
    question: 'Who can participate?',
    answer: 'Any student, from any major or school. You don’t need prior AI experience — just curiosity.',
  },
  {
    question: 'How much does it cost?',
    answer: 'Nothing. Food, swag, workshops, and mentorship are all free for participants.',
  },
  {
    question: 'Do I need a team?',
    answer: 'Teams can be up to four people. Come solo and we’ll help you find teammates at kickoff.',
  },
  {
    question: 'What should I bring?',
    answer: 'A laptop, a charger, and an idea (or not — we’ll have plenty of prompts to get you started).',
  },
]

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-8 border-t border-border px-6 py-24 md:px-10 md:py-32">
      <div className="mx-auto flex max-w-5xl flex-col gap-16">
        <h2 className="max-w-3xl text-balance text-3xl leading-tight tracking-tight md:text-5xl">
          Questions, <span className="font-serif italic text-accent">answered</span>.
        </h2>

        <div className="flex flex-col">
          {faqs.map((faq) => (
            <details key={faq.question} className="group border-t border-border py-6 last:border-b">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg [&::-webkit-details-marker]:hidden">
                {faq.question}
                <span
                  aria-hidden="true"
                  className="font-mono text-xl text-muted-foreground transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
