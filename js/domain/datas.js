// Datas "de calendário" são strings AAAA-MM-DD no fuso de Brasília.
export const FUSO = 'America/Sao_Paulo';
export const DIAS = ['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
export const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const fmtISO = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });
export const hoje = () => fmtISO.format(new Date());
const utc = (d) => new Date(d + 'T12:00:00Z');
export const somaDias = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const diaSemana = (d) => (utc(d).getUTCDay() + 6) % 7; // 0 = segunda
export const inicioSemana = (d) => somaDias(d, -diaSemana(d));
export const mesDe = (d) => d.slice(0, 7);
export const somaMes = (m, n) => { const [a, b] = m.split('-').map(Number); return new Date(Date.UTC(a, b - 1 + n, 15)).toISOString().slice(0, 7); };
export const fimMes = (m) => somaDias(somaMes(m, 1) + '-01', -1);
export const br = (d) => d ? d.split('-').reverse().join('/') : '';
export const brCurto = (d) => br(d).slice(0, 5);
export const nomeMes = (m) => `${MESES[+m.slice(5) - 1]} de ${m.slice(0, 4)}`;
export const hora = (ts) => ts ? new Date(ts).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }) : '';
