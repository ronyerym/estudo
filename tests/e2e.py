from playwright.sync_api import sync_playwright
import json, urllib.request, time, sys
U='http://localhost:8765/'
def sql(s): return json.load(urllib.request.urlopen(urllib.request.Request(U+'__db',data=json.dumps({'op':'sql','sql':s}).encode())))['rows']
res=[]
def ok(n,c,extra=''):
    res.append(c); print(('PASSOU ' if c else 'FALHOU ')+n, extra)
def login(page,email='a@x.com'):
    page.goto(U); page.fill('input[type=email]',email); page.fill('input[type=password]','senha1234'); page.click('text=Entrar'); page.wait_for_selector('#conteudo h1')
def sync(page): time.sleep(.8); page.wait_for_function("document.getElementById('sync').textContent.startsWith('Sincronizado')",timeout=60000)
def tab(page,h): page.goto(U+'#'+h); time.sleep(.4)
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def novo(w=1300,h=900):
        c=b.new_context(viewport={'width':w,'height':h},timezone_id='America/Sao_Paulo',locale='pt-BR'); pg=c.new_page()
        pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
        return c,pg
    c,pg=novo(); login(pg); sync(pg)
    pg.click('text=Instalar plano sugerido'); sync(pg)
    ok('1-2 disciplinas e matérias', sql('select count(*)::int n from disciplinas')[0]['n']==14 and sql('select count(*)::int n from materias')[0]['n']>60)
    pg.click('text=Gerar semana sugerida'); sync(pg)
    r=sql("select count(*)::int n, sum(duracao_min)::int m, min(data)::text d from planejamentos")[0]
    ok('3 planejamento (1ª semana parcial 01–03/01 = 15h)', r['m']==900, str(r))
    pg.click('text=Próxima →'); pg.click('text=Gerar semana sugerida'); sync(pg)
    r=sql("select sum(duracao_min)::int m from planejamentos where data between '2027-01-04' and '2027-01-10'")[0]
    ok('3b semana cheia = 30h', r['m']==1800, str(r))
    r=sql("select count(distinct p.data)::int n from planejamentos p join disciplinas d on d.id=p.disciplina_id where d.nome='Português' and p.data between '2027-01-04' and '2027-01-10'")[0]
    ok('3c Português >=4 dias', r['n']>=4, str(r))
    r=sql("select count(*)::int n from planejamentos where extract(isodow from data)=7 and tipo='estudo'")[0]; ok('3d domingo sem estudo',r['n']==0)
    pg.locator('table.responsiva tbody tr input[type=checkbox]').first.check(); sync(pg)
    ok('4 marcar concluída', sql('select count(*)::int n from planejamentos where concluido')[0]['n']==1)
    pg.screenshot(path='plano.png')
    # registro manual
    tab(pg,'registro'); pg.click('text=+ NOVA ATIVIDADE')
    d=pg.locator('dialog'); d.locator('select[name=disciplina_id]').select_option(label='Português'); d.locator('select[name=materia_id]').select_option(index=1)
    d.locator('input[name=data]').fill('2027-01-01'); d.locator('input[name=hh]').fill('1'); d.locator('input[name=mm]').fill('30'); d.get_by_role('button',name='Salvar').click(); sync(pg)
    ok('5 registro manual', sql('select sum(duracao_seg)::int s from atividades')[0]['s']==5400)
    ok('9 histórico', pg.locator('text=1h 30m 00s').count()>0)
    # cronômetro
    pg.click('text=+ NOVA ATIVIDADE'); d=pg.locator('dialog'); d.locator('.subabas >> text=Cronômetro').click()
    d.locator('select[name=disciplina_id]').select_option(label='Direito Administrativo'); d.get_by_role('button',name='INICIAR ATIVIDADE').click(); sync(pg)
    time.sleep(3); pg.reload(); pg.wait_for_selector('.cronometro'); sync(pg)
    ok('6/17 cronômetro sobrevive a recarregar', pg.inner_text('#relogio')>='0h 00m 02s', pg.inner_text('#relogio'))
    c2,pg2=novo(390,800); login(pg2); sync(pg2); pg2.wait_for_selector('.cronometro')
    ok('16a cronômetro visível em outro aparelho', True)
    pg2.click('text=Pausar'); sync(pg2); t0=pg2.inner_text('#relogio'); time.sleep(4); ok('7 pausa não conta', pg2.inner_text('#relogio')==t0, t0)
    pg2.click('text=Retomar'); sync(pg2); time.sleep(2); pg2.click('text=Concluir'); sync(pg2)
    r=sql("select a.duracao_seg s, extract(epoch from (a.fim-a.inicio))::int total, s.pausado_ms::int p from atividades a join sessoes_cronometro s on s.id=a.sessao_id")
    ok('8 conclusão registra tempo sem a pausa, uma vez', len(r)==1 and r[0]['s']<=r[0]['total']-3 and r[0]['p']>=3500, str(r))
    pg.reload(); pg.wait_for_selector('#conteudo h1'); sync(pg)
    ok('16b atividade aparece no 1º aparelho', pg.locator('.cronometro').count()==0 and 'Direito Administrativo' in pg.inner_text('#conteudo'))
    pg.locator('.subabas >> text=Disciplinas').click(); time.sleep(.3)
    ok('10 tempo por disciplina', '1h 30m 0' in pg.inner_text('#conteudo'))
    pg.screenshot(path='disc.png')
    # questões
    tab(pg,'questoes'); pg.locator('.lista-disc >> text=Direito Administrativo').click()
    m=pg.locator('details.card').first; m.locator('summary').click()
    m.locator('.painel-total input').fill('10'); m.locator('text=Salvar total').click(); sync(pg)
    def add(num,res,dica):
        m=pg.locator('details.card').first; n=m.locator('tr.nova')
        n.locator('input[aria-label=Número]').fill(num); n.locator('input[aria-label=Assunto]').fill('Dispensa'); n.locator('textarea').fill(dica); n.locator('select').select_option(res); n.locator('text=Adicionar').click(); sync(pg)
    add('1','acerto','Art. 75: prazo de dispensa'); add('2','erro','Banca trocou sempre por nunca'); add('3','','sem resultado'); add('1','acerto','duplicada')
    ok('11 questões sem duplicidade', sql('select count(*)::int n from questoes')[0]['n']==3)
    txt=pg.locator('details.card').first.inner_text()
    ok('13 percentual preenchido 30%', 'Preenchido: 30%' in txt)
    ok('12 acerto 50% ignora sem resultado', '50% de acerto' in txt)
    pg.screenshot(path='quest.png')
    pg.locator('.subabas >> text=Perfil das bancas').click(); time.sleep(.3); ok('perfil: dados insuficientes','dados insuficientes' in pg.inner_text('#conteudo'))
    # relatórios
    tab(pg,'relatorios'); ok('15 relatórios','Indicadores gerais' in pg.inner_text('#conteudo')); pg.screenshot(path='rel.png',full_page=True)
    def kpi(r): return pg.locator('.kpi',has_text=r).first.locator('strong').inner_text()
    pg.select_option('[data-foco=r-disciplina]',label='Direito Administrativo'); time.sleep(.2); pg.select_option('[data-foco=r-banca]','cebraspe'); time.sleep(.2); pg.select_option('[data-foco=r-resultado]','erro'); time.sleep(.3)
    pg.fill('[data-foco=r-mes]','2027-01'); time.sleep(.4)
    ok('14 filtros combinados', kpi('Questões respondidas')=='1' and kpi('Erros')=='1', kpi('Questões respondidas'))
    pg.click('text=Limpar filtros'); time.sleep(.3); ok('14b limpar', kpi('Questões respondidas')=='2')
    # offline
    tab(pg,'questoes'); pg.locator('.subabas >> text=Registro de questões').click(); time.sleep(.3)
    if not pg.locator('details.card').first.get_attribute('open') is not None: pg.locator('details.card').first.locator('summary').click()
    pg.route('**/__db',lambda r: r.abort()); 
    n=pg.locator('details.card').first.locator('tr.nova'); n.locator('input[aria-label=Número]').fill('9'); n.locator('text=Adicionar').click(); time.sleep(1.5)
    est=pg.inner_text('#sync'); ok('18a offline fica pendente','pendentes' in est.lower(), est)
    ok('18b nada gravado ainda', sql('select count(*)::int n from questoes')[0]['n']==3)
    pg.reload(); pg.wait_for_selector('#conteudo h1'); time.sleep(1); ok('18c pendência sobrevive a recarregar','(1)' in pg.inner_text('#sync'), pg.inner_text('#sync'))
    pg.unroute('**/__db'); pg.evaluate("dispatchEvent(new Event('online'))"); sync(pg)
    ok('18d reenviado uma única vez', sql('select count(*)::int n from questoes')[0]['n']==4)
    # conflito
    sync(pg2); tab(pg,'registro'); tab(pg2,'registro')
    aid=sql("select id from atividades where modalidade='manual'")[0]['id']
    sql(f"update atividades set duracao_seg=1000 where id='{aid}'")
    pg.locator('.subabas >> text=Atividades').click(); time.sleep(.3)
    pg.locator('tr',has_text='Português').locator('button[title=Editar]').click(); pg.locator('dialog input[name=hh]').fill('2'); pg.locator('dialog').get_by_role('button',name='Salvar').click()
    time.sleep(1.5); ok('conflito detectado', 'Erro' in pg.inner_text('#sync') and sql(f"select duracao_seg s from atividades where id='{aid}'")[0]['s']==1000, pg.inner_text('#sync'))
    pg.click('#sync'); pg.click('text=Aplicar a minha'); sync(pg); ok('conflito resolvido', sql(f"select duracao_seg s from atividades where id='{aid}'")[0]['s']==9000)
    pg.locator('tr',has_text='Português').locator('button[title=Excluir]').click(); pg.locator('dialog button.perigo').click(); sync(pg)
    ok('exclusão lógica sincronizada', sql(f"select excluido_em is not null x from atividades where id='{aid}'")[0]['x'])
    # segurança
    c3,pg3=novo(); login(pg3,'b@x.com'); sync(pg3); ok('19 outro usuário não vê nada','Instalar plano sugerido' in pg3.inner_text('#conteudo'))
    # responsividade
    for h in ['plano','registro','questoes','relatorios']:
        tab(pg2,h); sync(pg2); w=pg2.evaluate('document.documentElement.scrollWidth'); ok(f'20 celular sem rolagem lateral: {h}', w<=390, str(w)); pg2.screenshot(path=f'm_{h}.png')
    ok('sem erros de console', not [e for e in errs if 'ERR_FAILED' not in e and '400' not in e], str(errs[:5]))
    b.close()
print(sum(res),'de',len(res))
