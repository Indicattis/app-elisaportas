import jsPDF from 'jspdf';
import logoElisa from '@/assets/logo-elisa.png';

export interface EmpresaPDF { nome: string; cnpj: string; endereco: string; cidade: string; cep: string; telefone?: string | null; email?: string | null; site?: string | null }
export interface PortaProjeto { largura: number; altura: number; descricao?: string | null; cor?: string | null; tipo?: string | null }
export interface ProjetoPedidoData {
  numeroPedido: string; dataPedido?: string | null; valor?: number | null;
  cliente: string; documento?: string | null; local: string;
  portas: PortaProjeto[]; itens: string[];
  telefone?: string | null; email?: string | null; etapa?: string | null;
  linhas?: { nome: string; descricao?: string | null; quantidade: number }[];
  /** Optional overrides typed by the user before generating; empty keeps the default text. */
  atividade?: string | null; descricaoObjeto?: string | null; descricaoFuncional?: string | null;
}

const blue: [number, number, number] = [30, 64, 175];
const gray: [number, number, number] = [100, 100, 100];
const fmt = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const mm = (m: number) => Math.round(m * 1000).toLocaleString('pt-BR');
const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hoje = () => new Date().toLocaleDateString('pt-BR');

async function loadImage(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(blob); });
}

function findItem(itens: string[], re: RegExp) {
  const hit = itens.filter(i => re.test(i));
  return hit.length ? Array.from(new Set(hit)).slice(0, 3).join('; ') : null;
}

class Doc {
  pdf = new jsPDF({ format: 'a4' });
  W = this.pdf.internal.pageSize.getWidth();
  H = this.pdf.internal.pageSize.getHeight();
  m = 15; y = 0; page = 0;
  constructor(private empresa: EmpresaPDF, private logo: string | null) {}
  newPage(title: string, subtitle?: string) {
    if (this.page > 0) this.pdf.addPage();
    this.page++;
    const { pdf, m, W, H, empresa } = this;
    if (this.logo) { try { pdf.addImage(this.logo, 'PNG', m, 10, 40, 12); } catch { /* sem logo */ } }
    pdf.setTextColor(...gray).setFont('helvetica', 'normal').setFontSize(7.5);
    [empresa.nome, `CNPJ: ${empresa.cnpj}`, `${empresa.endereco} — ${empresa.cidade} — CEP ${empresa.cep}`,
      [empresa.telefone, empresa.email, empresa.site].filter(Boolean).join(' • ')]
      .forEach((l, i) => pdf.text(l, W - m, 12 + i * 3.6, { align: 'right' }));
    pdf.setDrawColor(...blue).setLineWidth(0.6).line(m, 28, W - m, 28);
    pdf.setTextColor(0).setFont('helvetica', 'bold').setFontSize(16).text(title, W / 2, 40, { align: 'center' });
    this.y = 46;
    if (subtitle) { pdf.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...gray); const s = pdf.splitTextToSize(subtitle, W - 2 * m); pdf.text(s, W / 2, 46, { align: 'center' }); this.y += s.length * 4.5; }
    this.y += 4;
    pdf.setDrawColor(200).setLineWidth(0.2).line(m, H - 14, W - m, H - 14);
    pdf.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...gray);
    pdf.text(`REV. 00 • ${hoje()} • PRELIMINAR — NÃO LIBERADO PARA EXECUÇÃO`, m, H - 9);
    pdf.text(String(this.page), W - m, H - 9, { align: 'right' });
  }
  table(rows: [string, string][], compact = false) {
    const { pdf, m, W } = this; const labelW = compact ? 37 : 50;
    const fontSize = compact ? 7.5 : 8.8;
    const lineHeight = compact ? 3.2 : 4.2;
    const baseline = compact ? 3.6 : 4.8;
    rows.forEach(([k, v]) => {
      pdf.setFont('helvetica', 'normal').setFontSize(fontSize);
      const lines = pdf.splitTextToSize(v || 'A confirmar', W - 2 * m - labelW - 6);
      const h = Math.max(compact ? 5 : 7, lines.length * lineHeight + (compact ? 1.8 : 2.8));
      if (this.y + h > this.H - 20) { this.newPage('Memorial descritivo (continuação)'); pdf.setFont('helvetica', 'normal').setFontSize(fontSize); }
      pdf.setFillColor(241, 245, 252).rect(m, this.y, labelW, h, 'F');
      pdf.setDrawColor(215).setLineWidth(0.2).rect(m, this.y, W - 2 * m, h);
      pdf.setTextColor(...blue).setFont('helvetica', 'bold').text(k, m + 3, this.y + baseline);
      pdf.setTextColor(30).setFont('helvetica', 'normal').text(lines, m + labelW + 3, this.y + baseline);
      this.y += h;
    });
    this.y += compact ? 3 : 6;
  }
  heading(t: string, compact = false) {
    // Respiro acima do título: sem ele ele encosta na tabela do bloco anterior.
    this.y += compact ? 5 : 7;
    this.pdf.setTextColor(...blue).setFont('helvetica', 'bold').setFontSize(compact ? 9 : 11).text(t, this.m, this.y);
    this.y += compact ? 4.5 : 6;
  }
  para(t: string) {
    const { pdf, m, W } = this; pdf.setTextColor(40).setFont('helvetica', 'normal').setFontSize(9.5);
    const l = pdf.splitTextToSize(t, W - 2 * m); pdf.text(l, m, this.y); this.y += l.length * 4.6 + 5;
  }
}

const navy: [number, number, number] = [23, 50, 89];
function drawPorta(d: Doc, p: PortaProjeto) {
  const { pdf, m, W } = d;
  const top0 = d.y + 2, frontW = 125, maxH = 68;
  pdf.setFont('times', 'normal').setFontSize(8.5).setTextColor(...navy);
  pdf.text('VISTA FRONTAL — ESQUEMÁTICA', m + 10 + frontW / 2, top0, { align: 'center' });
  pdf.text('VISTA LATERAL', W - m - 18, top0, { align: 'center' });
  if (!(p.largura > 0 && p.altura > 0)) { d.y = top0 + 10; pdf.text('Medidas a confirmar', m, d.y); d.y += 8; return; }
  const scale = Math.min(frontW / p.largura, maxH / p.altura);
  const w = p.largura * scale, h = p.altura * scale;
  const x = m + 16 + (frontW - w) / 2, top = top0 + 12, cx = 6, gw = 2.5, sol = 3;
  pdf.setFont('times', 'normal').setFontSize(7).text('Eixo / conjunto de enrolamento', x + w / 2, top - 2, { align: 'center' });
  pdf.setDrawColor(...navy).setLineWidth(0.3).setFillColor(240, 243, 248).rect(x, top, w, cx, 'FD');
  pdf.setFillColor(...navy).rect(x + w, top + 1, 8, cx - 2, 'F');
  pdf.text('Motor', x + w + 4, top - 2, { align: 'center' });
  const ct = top + cx, cb = top + h;
  pdf.rect(x, ct, gw, h - cx, 'F'); pdf.rect(x + w - gw, ct, gw, h - cx, 'F');
  pdf.rect(x, cb - sol, w, sol, 'F');
  pdf.setLineWidth(0.25);
  for (let s = ct + 2; s < cb - sol; s += 2.2) pdf.line(x + gw, s, x + w - gw, s);
  // cotas
  pdf.setDrawColor(...navy).setLineWidth(0.25);
  const dy = cb + 5; pdf.line(x, dy, x + w, dy); pdf.line(x, dy - 2, x, dy + 2); pdf.line(x + w, dy - 2, x + w, dy + 2);
  const dx = x - 8; pdf.line(dx, top, dx, cb); pdf.line(dx - 2, top, dx + 2, top); pdf.line(dx - 2, cb, dx + 2, cb);
  pdf.setTextColor(...navy).setFontSize(8);
  pdf.text(`${mm(p.largura)} mm`, x + w / 2, dy + 4.5, { align: 'center' });
  pdf.text([mm(p.altura), 'mm'], dx - 2, (top + cb) / 2, { align: 'right' });
  pdf.setFontSize(7.5);
  pdf.text(`Vão informado: ${fmt(p.largura * p.altura)} m²`, x + 6, dy + 11);
  pdf.text('Quantidade de lâminas apenas ilustrativa', x + 6, dy + 15);
  // lateral
  const lx = W - m - 26;
  pdf.setFillColor(240, 243, 248).circle(lx, top + 6, 7, 'FD'); pdf.circle(lx, top + 6, 2.2, 'S');
  pdf.line(lx + 5, top + 12, lx + 5, cb); pdf.line(lx + 6.5, top + 12, lx + 6.5, cb);
  pdf.line(lx - 4, cb, lx + 16, cb);
  pdf.setFontSize(7);
  pdf.text('Enrolamento', lx + 9, top + 18); pdf.text(['Guia lateral', 'a dimensionar'], lx + 9, top + 26);
  pdf.text('Sem escala definida', lx + 5, cb + 6, { align: 'center' });
  d.y = dy + 20;
}

async function setup(empresa: EmpresaPDF) {
  let logo: string | null = null;
  try { logo = await loadImage(logoElisa); } catch { logo = null; }
  return new Doc(empresa, logo);
}

const area = (ps: PortaProjeto[]) => ps.reduce((s, p) => s + p.largura * p.altura, 0);
const dimsTxt = (p: PortaProjeto) => `${mm(p.largura)} × ${mm(p.altura)} mm (largura × altura); área de ${fmt(p.largura * p.altura)} m²`;

export async function gerarProjetoMemorialPDF(empresa: EmpresaPDF, data: ProjetoPedidoData): Promise<Blob> {
  const d = await setup(empresa);
  const portas = data.portas.length ? data.portas : [{ largura: 0, altura: 0 }];
  portas.forEach((p, i) => {
    const subtitle = `Porta ${i + 1} de ${portas.length} | Pedido #${data.numeroPedido}`;
    d.newPage('Projeto técnico preliminar', subtitle);
    const dt = data.dataPedido ? new Date(data.dataPedido).toLocaleDateString('pt-BR') : '';
    d.heading('Pedido', true);
    d.table([
      ['Pedido / data', [`#${data.numeroPedido}`, dt].filter(Boolean).join(' — ')],
      ['Etapa / valor', [data.etapa?.replace(/_/g, ' '), data.valor ? money(data.valor) : null].filter(Boolean).join(' — ')],
      ['Total do pedido', `${data.portas.length} porta(s) — ${fmt(area(data.portas))} m²`],
      ['Executora', `${empresa.nome} — CNPJ ${empresa.cnpj}`],
    ], true);
    d.heading('Cliente', true);
    d.table([
      ['Nome / documento', [data.cliente, data.documento].filter(Boolean).join(' — ')],
      ['Contato', [data.telefone, data.email].filter(Boolean).join(' — ')],
      ['Endereço', data.local],
    ], true);
    d.heading(`Porta ${i + 1} de ${portas.length}`, true);
    d.table([
      ['Descrição', p.descricao || 'Porta de enrolar'],
      ['Dimensões', p.largura > 0 ? dimsTxt(p) : ''],
      ['Acabamento', p.cor ? `Pintura ${p.cor}` : 'Sem pintura / a confirmar'],
    ], true);
    // Keep the complete drawing and its note above the footer, without shrinking it.
    const note = 'Representação conceitual. Cotas referentes ao vão informado, sujeito a levantamento. Posição do motor, sentido de enrolamento e folgas superiores/laterais a confirmar.';
    d.pdf.setFont('helvetica', 'italic').setFontSize(8);
    const noteLines = d.pdf.splitTextToSize(note, d.W - 2 * d.m);
    const drawingHeight = p.largura > 0 && p.altura > 0
      ? Math.min(125 / p.largura, 68 / p.altura) * p.altura + 39
      : 20;
    if (d.y + 11 + drawingHeight + noteLines.length * 3.3 > d.H - 20) {
      d.newPage('Prancha de conjunto', subtitle);
    }
    d.heading('01 / Prancha de conjunto');
    drawPorta(d, p);
    d.pdf.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...gray);
    d.pdf.text(noteLines, d.m, d.y);
  });

  d.newPage('Memorial descritivo');
  d.heading('02 / Itens do pedido');
  const ls = data.linhas ?? [];
  if (!ls.length) d.para('Nenhum item cadastrado no pedido.');
  else d.table(ls.map(l => [`${fmt(l.quantidade, l.quantidade % 1 ? 2 : 0)} × ${l.nome}`.slice(0, 40), l.descricao || '—'] as [string, string]));
  d.heading('03 / Descrição funcional');
  d.para(data.descricaoFuncional?.trim() || 'O conjunto previsto consiste em cortina metálica articulada que se desloca verticalmente pelas guias e se enrola em eixo superior acionado por motor. Os esforços são transferidos aos suportes e à estrutura existente. A adequação dessa estrutura deverá ser comprovada.');
  d.heading('04 / Limites do documento');
  d.para('As características acima são informações do pedido e do solicitante, não resultados de inspeção ou cálculo. Não há comprovação de capacidade do motor, resistência ao vento, estabilidade ou conformidade da instalação.');

  d.newPage('Verificações de engenharia', '05 / Pendências para emissão do projeto definitivo');
  d.heading('Dimensionamento estrutural e mecânico');
  d.para('Determinar massa real da cortina e acessórios; verificar flexão, torção, resistência e deformação do eixo; avaliar mancais, soldas, testeiras, suportes, guias, retenção lateral e ancoragens. Determinar ações de vento conforme localização, exposição e condições de uso, considerando a ABNT NBR 6123 em sua edição aplicável.');
  d.heading('Acionamento e segurança');
  d.para('Conferir torque requerido ao longo do enrolamento, raio efetivo, perdas, capacidade e regime do motor. Verificar freio, proteção contra queda, limites de curso, dispositivos de proteção contra esmagamento, aterramento e comando. Avaliar requisitos aplicáveis da NR-10, NR-12 e ABNT NBR 5410 conforme instalação e uso.');
  d.heading('Levantamento em obra');
  d.para('Confirmar vão livre, prumo e nível, espaço para enrolamento (bandeira), condições da estrutura de fixação e ponto de energia para o motor antes da liberação para fabricação.');
  return d.pdf.output('blob');
}

export async function gerarMinutaPortaPDF(empresa: EmpresaPDF, data: ProjetoPedidoData): Promise<Blob> {
  const d = await setup(empresa);
  d.newPage('Minuta — Porta de enrolar', `Pedido #${data.numeroPedido}`);
  const total = area(data.portas);
  const n = data.portas.length;
  d.table([
    ['Empresa executora', `${empresa.nome} — CNPJ ${empresa.cnpj}`],
    ['Contratante', [data.cliente, data.documento].filter(Boolean).join(' — ')],
    ['Local', data.local],
    ['Contrato', [`Pedido #${data.numeroPedido}`, data.valor ? `valor ${money(data.valor)}` : null, data.dataPedido ? `data ${new Date(data.dataPedido).toLocaleDateString('pt-BR')}` : null].filter(Boolean).join(' — ')],
    ['Atividade', data.atividade?.trim() || 'Fabricação e fornecimento de porta de enrolar, conforme pedido.'],
    ['Quantidade', `${String(n).padStart(2, '0')} porta${n === 1 ? '' : 's'} de enrolar; ${fmt(total)} m²`],
  ]);
  d.heading('Descrição do objeto');
  const motor = findItem(data.itens, /motor/i);
  const desc = data.portas.map((p, i) =>
    `${n > 1 ? `Porta ${i + 1}: p` : 'P'}orta de enrolar com dimensões de ${fmt(p.largura)} m × ${fmt(p.altura)} m, área de ${fmt(p.largura * p.altura)} m²${p.cor ? `, pintura ${p.cor}` : ''}`).join('; ');
  d.para(data.descricaoObjeto?.trim() || `${desc || 'Porta de enrolar com dimensões a confirmar'}. Cortina em lâminas de aço galvanizado${motor ? `, acionamento por ${motor}` : ', motorizada'}. Eixo e guias sujeitos a verificação e dimensionamento técnico.`);
  return d.pdf.output('blob');
}
