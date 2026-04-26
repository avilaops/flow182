import Link from 'next/link';

export const metadata = { title: 'Termos · Flow 182' };

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-flow-bg px-6 py-16 text-white">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-xs text-white/50 hover:text-white">← Início</Link>
        <h1 className="mb-2 mt-3 text-4xl font-bold">Termos de <span className="gradient-text">Uso</span></h1>
        <p className="mb-10 text-sm text-white/50">Última atualização: 25 de abril de 2026</p>

        <article className="space-y-6 text-sm leading-relaxed text-white/80">
          <Section title="1. Aceitação">
            <p>
              Ao criar uma conta no Flow 182 você concorda com estes termos.
              Se não concordar, não use o serviço.
            </p>
          </Section>
          <Section title="2. O que é o Flow 182">
            <p>
              Plataforma para gerar aplicações web com IA via prompts em linguagem natural.
              O serviço inclui editor, preview, persistência de projetos e compartilhamento público opcional.
            </p>
          </Section>
          <Section title="3. Sua conta">
            <ul className="list-disc space-y-1 pl-6 text-white/70">
              <li>Você é responsável por manter sua senha segura.</li>
              <li>Não compartilhe credenciais; cada conta é pessoal.</li>
              <li>Avise-nos imediatamente em caso de uso não autorizado.</li>
            </ul>
          </Section>
          <Section title="4. Conteúdo gerado">
            <ul className="list-disc space-y-1 pl-6 text-white/70">
              <li>Você é dono do código gerado a partir dos seus prompts.</li>
              <li>Você é responsável pelo uso do código (revisão de segurança, conformidade legal).</li>
              <li>O Flow 182 não garante que o código gerado seja livre de bugs ou apto a um propósito específico.</li>
            </ul>
          </Section>
          <Section title="5. Uso aceitável">
            <p>É proibido usar o Flow 182 para:</p>
            <ul className="list-disc space-y-1 pl-6 text-white/70">
              <li>Gerar conteúdo ilegal, abusivo, malicioso ou que viole direitos de terceiros.</li>
              <li>Tentar contornar limites de créditos ou de plano.</li>
              <li>Realizar engenharia reversa, scraping massivo ou abusar da API.</li>
            </ul>
            <p>Violações podem resultar em suspensão imediata da conta.</p>
          </Section>
          <Section title="6. Planos e créditos">
            <ul className="list-disc space-y-1 pl-6 text-white/70">
              <li>O plano Free oferece 50 mensagens IA / mês.</li>
              <li>Planos pagos têm cobrança mensal recorrente.</li>
              <li>Cancele a qualquer momento; sem reembolsos parciais.</li>
            </ul>
          </Section>
          <Section title="7. Disponibilidade">
            <p>
              Buscamos máxima disponibilidade, mas o serviço é fornecido <i>“como está”</i>,
              sem garantias absolutas. Manutenções podem causar indisponibilidades programadas.
            </p>
          </Section>
          <Section title="8. Limitação de responsabilidade">
            <p>
              O Flow 182 e a AvilaOps não se responsabilizam por danos indiretos, lucros cessantes
              ou perda de dados decorrentes do uso ou impossibilidade de uso do serviço.
            </p>
          </Section>
          <Section title="9. Encerramento">
            <p>
              Você pode excluir sua conta a qualquer momento em
              <Link href="/settings" className="text-flow-pink hover:underline"> /settings</Link>.
              Podemos encerrar contas que violem estes termos sem aviso prévio.
            </p>
          </Section>
          <Section title="10. Mudanças nos termos">
            <p>
              Podemos atualizar estes termos. Mudanças relevantes serão comunicadas por e-mail
              ou na própria plataforma com 7 dias de antecedência.
            </p>
          </Section>
          <Section title="11. Contato">
            <p>
              Dúvidas? <a href="mailto:legal@flow182.dev" className="text-flow-pink hover:underline">legal@flow182.dev</a>.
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
