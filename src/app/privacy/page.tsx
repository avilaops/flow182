import Link from 'next/link';

export const metadata = { title: 'Privacidade · Flow 182' };

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-flow-bg px-6 py-16 text-white">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-xs text-white/50 hover:text-white">← Início</Link>
        <h1 className="mb-2 mt-3 text-4xl font-bold">Política de <span className="gradient-text">Privacidade</span></h1>
        <p className="mb-10 text-sm text-white/50">Última atualização: 25 de abril de 2026</p>

        <article className="prose-flow space-y-6 text-sm leading-relaxed text-white/80">
          <Section title="1. Quais dados coletamos">
            <p>Coletamos apenas o necessário para você usar o Flow 182:</p>
            <ul className="list-disc space-y-1 pl-6 text-white/70">
              <li><b>Conta:</b> nome, e-mail e senha (armazenada com hash bcrypt).</li>
              <li><b>Projetos:</b> os prompts que você envia, o HTML gerado e o histórico de mensagens.</li>
              <li><b>Uso:</b> contagem de mensagens IA para controle de créditos.</li>
            </ul>
          </Section>
          <Section title="2. Como usamos seus dados">
            <p>
              Usamos seus dados exclusivamente para autenticar você, gerar apps com IA,
              persistir seus projetos e calcular consumo de créditos.
              <b> Não vendemos nem compartilhamos seus dados</b> com terceiros para marketing.
            </p>
          </Section>
          <Section title="3. Provedores de IA">
            <p>
              Os prompts que você envia são processados por provedores de modelos (Groq, OpenAI compatível).
              Eles podem reter logs por curto prazo conforme a política deles, mas não treinam modelos com seus dados.
            </p>
          </Section>
          <Section title="4. Projetos públicos">
            <p>
              Quando você marca um projeto como <b>público</b>, qualquer pessoa com o link de share
              pode visualizá-lo, copiá-lo ou forkar. Você pode tornar privado a qualquer momento.
            </p>
          </Section>
          <Section title="5. Seus direitos (LGPD/GDPR)">
            <ul className="list-disc space-y-1 pl-6 text-white/70">
              <li>Acessar e exportar seus projetos.</li>
              <li>Corrigir nome ou senha em <Link href="/settings" className="text-flow-pink hover:underline">/settings</Link>.</li>
              <li>Excluir sua conta — todos os projetos, mensagens e dados são removidos em cascata.</li>
            </ul>
          </Section>
          <Section title="6. Cookies">
            <p>
              Usamos um único cookie de sessão (httpOnly, sameSite=lax) para manter você logado.
              Não usamos cookies de tracking ou publicidade.
            </p>
          </Section>
          <Section title="7. Contato">
            <p>
              Dúvidas? Escreva para <a href="mailto:privacy@flow182.dev" className="text-flow-pink hover:underline">privacy@flow182.dev</a>.
            </p>
          </Section>
        </article>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold text-white">{title}</h2>
      <div className="space-y-2 text-white/70">{children}</div>
    </section>
  );
}
