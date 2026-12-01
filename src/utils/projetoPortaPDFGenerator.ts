import jsPDF from 'jspdf';
import logoElisa from '@/assets/logo-elisa.png';

export interface EmpresaPDF { nome: string; cnpj: string; endereco: string; cidade: string; cep: string; telefone?: string | null; email?: string | null; site?: string | null }
export interface PortaProjeto { largura: number; altura: number; descricao?: string | null; cor?: string | null; tipo?: string | null }
export interface ProjetoPedidoData {
  numeroPedido: string; dataPedido?: string | null; valor?: number | null;
  cliente: string; documento?: string | null; local: string;
  portas: PortaProjeto[]; itens: string[];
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
  table(rows: [string, string][]) {
    const { pdf, m, W } = this; const labelW = 50;
    rows.forEach(([k, v]) => {
      pdf.setFont('helvetica', 'normal').setFontSize(9.5);
      const lines = pdf.splitTextToSize(v || 'A confirmar', W - 2 * m - labelW - 6);
      const h = Math.max(9, lines.length * 4.6 + 4.4);
      pdf.setFillColor(241, 245, 252).rect(m, this.y, labelW, h, 'F');
      pdf.setDrawColor(215).setLineWidth(0.2).rect(m, this.y, W - 2 * m, h);
      pdf.setTextColor(...blue).setFont('helvetica', 'bold').text(k, m + 3, this.y + 5.8);
      pdf.setTextColor(30).setFont('helvetica', 'normal').text(lines, m + labelW + 3, this.y + 5.8);
      this.y += h;
    });
    this.y += 6;
  }
  heading(t: string) { this.pdf.setTextColor(...blue).setFont('helvetica', 'bold').setFontSize(11).text(t, this.m, this.y); this.y += 6; }
  para(t: string) {
    const { pdf, m, W } = this; pdf.setTextColor(40).setFont('helvetica', 'normal').setFontSize(9.5);
    const l = pdf.splitTextToSize(t, W - 2 * m); pdf.text(l, m, this.y); this.y += l.length * 4.6 + 5;
  }
}

function drawPorta(d: Doc, p: PortaProjeto) {
  const { pdf, m, W } = d;
  const boxTop = d.y + 6, boxH = 105, frontW = 115;
  pdf.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(60);
  pdf.text('VISTA FRONTAL — ESQUEMÁTICA', m + frontW / 2, d.y + 2, { align: 'center' });
  pdf.text('VISTA LATERAL', W - m - 30, d.y + 2, { align: 'center' });
  if (p.largura > 0 && p.altura > 0) {
    const scale = Math.min((frontW - 30) / p.largura, (boxH - 30) / p.altura);
    const w = p.largura * scale, h = p.altura * scale;
    const x = m + 18 + (frontW - 30 - w) / 2, top = boxTop + 8;
    pdf.setDrawColor(90).setLineWidth(0.3);
    pdf.setFillColor(190, 190, 190).rect(x, top, w, 9, 'FD');
    pdf.setFillColor(140, 140, 140).rect(x - 4, top + 9, 4, h - 9, 'FD'); pdf.rect(x + w, top + 9, 4, h - 9, 'FD');
    pdf.setFillColor(232, 240, 252).rect(x, top + 9, w, h - 9, 'F');
    pdf.setDrawColor(...blue).setLineWidth(0.15);
    for (let s = top + 14; s < top + h; s += 4) pdf.line(x, s, x + w, s);
    pdf.setLineWidth(0.5).line(x, top + h, x + w, top + h);
    pdf.setTextColor(80).setFont('helvetica', 'normal').setFontSize(7).text('Eixo / conjunto de enrolamento', x + w / 2, top + 5.5, { align: 'center' });
    const b = top + h; pdf.setDrawColor(50).setLineWidth(0.25);
    pdf.line(x, b + 3, x + w, b + 3); pdf.line(x, b + 1, x, b + 5); pdf.line(x + w, b + 1, x + w, b + 5);
    pdf.line(x - 10, top, x - 10, b); pdf.line(x - 12, top, x - 8, top); pdf.line(x - 12, b, x - 8, b);
    pdf.setTextColor(0).setFont('helvetica', 'bold').setFontSize(9);
    pdf.text(`${mm(p.largura)} mm`, x + w / 2, b + 9, { align: 'center' });
    pdf.text(`${mm(p.altura)} mm`, x - 12, top + h / 2, { angle: 90, align: 'center' });
    pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...gray);
    pdf.text(`Vão informado: ${fmt(p.largura * p.altura)} m²`, x + w / 2, b + 14, { align: 'center' });
    pdf.text('Quantidade de lâminas apenas ilustrativa', x + w / 2, b + 18, { align: 'center' });
    // lateral
    const lx = W - m - 30, lTop = top;
    pdf.setDrawColor(90).setLineWidth(0.3).setFillColor(200, 200, 200).circle(lx, lTop + 9, 8, 'FD');
    pdf.setFillColor(120, 120, 120).rect(lx + 9, lTop + 3, 8, 10, 'FD');
    pdf.setFillColor(160, 160, 160).rect(lx - 2, lTop + 17, 4, h - 17, 'FD');
    pdf.setTextColor(60).setFontSize(7);
    pdf.text('Motor', lx + 13, lTop + 1, { align: 'center' });
    pdf.text('Enrolamento', lx - 10, lTop + 9, { align: 'right' });
    pdf.text('Guia lateral', lx + 4, lTop + h / 2, {});
    pdf.text('Sem escala definida', lx, lTop + h + 6, { align: 'center' });
  }
  d.y = boxTop + boxH + 4;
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
    d.newPage('Projeto técnico preliminar', `Porta de enrolar ${portas.length > 1 ? `${i + 1} de ${portas.length} ` : ''}| Pedido #${data.numeroPedido} | ${data.local}`);
    d.table([
      ['Executora', `${empresa.nome} — CNPJ ${empresa.cnpj}`],
      ['Contratante', [data.cliente, data.documento].filter(Boolean).join(' — ')],
      ['Dimensões informadas', p.largura > 0 ? dimsTxt(p) : 'A confirmar'],
      ['Acabamento', p.cor ? `Pintura ${p.cor}` : 'Sem pintura / a confirmar'],
    ]);
    d.heading('01 / Prancha de conjunto');
    drawPorta(d, p);
    d.pdf.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...gray);
    d.pdf.text(d.pdf.splitTextToSize('Representação conceitual. Cotas referentes ao vão informado, sujeito a levantamento. Posição do motor, sentido de enrolamento e folgas superiores/laterais a confirmar.', d.W - 2 * d.m), d.m, d.y);
  });

  const it = data.itens;
  d.newPage('Memorial descritivo');
  d.heading('02 / Caracterização e componentes');
  d.table([
    ['Cortina', findItem(it, /l[aâ]mina|meia.?cana|cortina|perfil/i) ?? 'Lâminas meia-cana em aço galvanizado. Geometria e espessura a confirmar.'],
    ['Eixo', findItem(it, /eixo|tubo/i) ?? 'Diâmetro, espessura, material, mancais e flecha a calcular.'],
    ['Motor', findItem(it, /motor/i) ?? 'Fabricante, modelo, capacidade, tensão e freio a confirmar.'],
    ['Testeiras', findItem(it, /testeira/i) ?? 'Geometria, espessura, reforços e fixações a verificar.'],
    ['Guias laterais', findItem(it, /guia/i) ?? 'Perfil, material, espessura e profundidade de encaixe a dimensionar.'],
    ['Soleira inferior', findItem(it, /soleira|fundo|base/i) ?? 'Perfil de fechamento e reforço inferior a especificar.'],
    ['Comando e segurança', findItem(it, /central|controle|botoeira|nobreak|fim de curso/i) ?? 'Comando, fins de curso, proteção elétrica e operação de emergência a verificar.'],
  ]);
  d.heading('03 / Descrição funcional');
  d.para('O conjunto previsto consiste em cortina metálica articulada que se desloca verticalmente pelas guias e se enrola em eixo superior acionado por motor. Os esforços são transferidos aos suportes e à estrutura existente. A adequação dessa estrutura deverá ser comprovada.');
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
    ['Atividade', 'Fabricação e fornecimento de porta de enrolar, conforme pedido.'],
    ['Quantidade', `${String(n).padStart(2, '0')} porta${n === 1 ? '' : 's'} de enrolar; ${fmt(total)} m²`],
  ]);
  d.heading('Descrição do objeto');
  const motor = findItem(data.itens, /motor/i);
  const desc = data.portas.map((p, i) =>
    `${n > 1 ? `Porta ${i + 1}: p` : 'P'}orta de enrolar com dimensões de ${fmt(p.largura)} m × ${fmt(p.altura)} m, área de ${fmt(p.largura * p.altura)} m²${p.cor ? `, pintura ${p.cor}` : ''}`).join('; ');
  d.para(`${desc || 'Porta de enrolar com dimensões a confirmar'}. Cortina em lâminas de aço galvanizado${motor ? `, acionamento por ${motor}` : ', motorizada'}. Eixo e guias sujeitos a verificação e dimensionamento técnico.`);
  return d.pdf.output('blob');
}
