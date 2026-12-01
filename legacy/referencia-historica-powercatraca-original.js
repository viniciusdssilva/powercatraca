var release = '';
var id = '';

// lê uma string HH:MM e transforma em inteiro
function parseHHMM(hhmm) {
	var match = /([0-2][0-9]):([0-6][0-9])/.exec(hhmm);
	
	if (match == null)
		throw 'Horário inválido: ' + hhmm;
	
	var hh = parseInt(match[1], 10);
	var mm = parseInt(match[2], 10);
	
	if (hh >= 24 || mm >= 60)
		throw 'Horário inválido: ' + hhmm;
	
	return hh*60 + mm;
}

// lê um inteiro (possivelmente negativo) e transforma em string (incluindo '+' ou '-')
function toHHMM(mins) {
	if (mins == 0)
		return ' 00:00';
	
	var sign = mins < 0 ? '-' : '+';
	mins = Math.abs(mins);
	
	var HH = mins/60|0;
	var MM = mins%60;
	
	return sign + ('00' + HH).slice(-2) + ':' + ('00' + MM).slice(-2);
}

// lê uma string de HH:MMs e transforma em array de inteiros (permite intervalos entre parênteses para F1)
function parseHHMMs(hhmm) {
	var splits = hhmm.split(' ');
	var result = [];
	
	var closenext = 0;
	var maxval = -1;
	
	for(var i in splits) {
		var match = /^(\(?)([0-2][0-9]):([0-6][0-9])(\)?)$/.exec(splits[i]);
		
		if (match == null)
			throw 'Marcações inválidas: "' + hhmm + '" (' + splits[i] + ')';
		
		var mul = match[1] == '(' ? -1 : 1;
		var hh = parseInt(match[2], 10);
		var mm = parseInt(match[3], 10);
		
		if (mul == -1)
			if (closenext > 0 || i % 2 == 0)
				throw 'Marcações inválidas: "' + hhmm + '" (' + splits[i] + ')';
			else
				closenext = 2;
			
		// é assim que se faz xor!
		if ((match[4] == ')') != (closenext == 1))
				throw 'Marcações inválidas: "' + hhmm + '" (' + splits[i] + ')';
		
		closenext--;
		
		var val = (hh*60 + mm);
		if (val < maxval)
			throw 'Marcações inválidas: "' + hhmm + '" (' + splits[i] + ')';
		else
			maxval = val;
			
		result.push(mul * val);
	}
	
	return result;
}

// lê um array de inteiros e emite uma string de HH:MMs (permite elemento negativo, que é impresso como um par entre parênteses, para F1)
function toHHMMs(mins) {
	var result = '';
	
	var closenext = 0;
	for(var i in mins) {
		result += ' ';
		
		if (mins[i] < 0) {
			if (closenext > 0)
				throw "Marcações inválidas";
				
			result += '(';
			closenext = 2;
		}
			
		mins[i] = Math.abs(mins[i]);
		
		var hh = mins[i]/60|0;
		var mm = mins[i]%60;

		result += ('00' + hh).slice(-2) + ':' + ('00' + mm).slice(-2);

		if (closenext == 1) {
			result += ')';
		}
							
		closenext--;
	}
	if (closenext > 0)
		throw "Marcações inválidas";
		
	return result.slice(1);
}

function clamp(x, min, max) {
	return [min, x, max].sort(function(a,b) { return a - b; })[1];
}


// API da catraca
// classe Catraca trata todos os horários como minutos
function rodaCatraca(marcacoes) {
	var onde = 0;
	var duracao = [0, 0];
	var duracaoSemLimite = [0, 0];
	var ultimo = undefined;
	var faixas = [config.almoco, config.flexivel];
	var creditoMaximo = config.creditoMaximo;
	var jornadaNormal = config.jornadaNormal;

	for (var i in marcacoes) {
		// marcacao negativa == F1
		// o retorno do F1 é positivo mesmo
		if (ultimo !== undefined) {
			// o retorno do F1 é detectado pelo último negativo
			var l_onde = ultimo < 0 ? (1 - onde) : onde;

			var d = Math.abs(marcacoes[i]) - Math.abs(ultimo);
			duracaoSemLimite[l_onde] += Math.max(0, d);
		
			if (faixas[l_onde]) {
				d = 
					Math.min(faixas[l_onde].fim, Math.abs(marcacoes[i])) -
					Math.max(faixas[l_onde].ini, Math.abs(ultimo));
		
				duracao[l_onde] += Math.max(0, d);
			}		
		}
	
		onde = 1 - onde;
		ultimo = marcacoes[i];
	}

	return {
		ultimaMarcacao: ultimo,
		dentro: onde == 1,
		multaAlmoco: Math.max(60 - duracao[0], 0),
		duracaoAlmoco: faixas[0] ? duracao[0] : 0,
		getCredito: function(saida) {
			if (saida === undefined) {
				if (!this.dentro)
					saida = this.ultimaMarcacao;
				else
					throw "Especificar horário de saída";
			} else {
				if (!this.dentro)
					throw "Não pode especificar horário de saída quando já está fora";
			}
			
			var naFaixa1 = (function(min, max) { return function(val) { return clamp(val, min, max); }; }) (faixas[1].ini, faixas[1].fim);

			var total = duracao[1] + (naFaixa1(saida) - naFaixa1(this.ultimaMarcacao));
			
			if (faixas[0])
				// lanche (acréscimo da saída do almoço, limitado a 15')
				// ou almoço de 1h (desconto da multa de almoço)
				total += (total <= 6*60) ? Math.min(15, duracaoSemLimite[0]) : -this.multaAlmoco;
			
			if (total < jornadaNormal/2)
				return null;
			
			var credito = total - jornadaNormal;
			if (credito < 0) {
				// desconto de até 15' no débito
				credito += Math.min(15, -credito);
			}
			
			// limitado ao crédito máximo
			return Math.min(credito, creditoMaximo);
		},
		getSaidaParaDuracao: function(d) {
			if (!this.dentro)
				throw "Não pode calcular horário de saída quando já está fora";
				
			var dentro = duracao[1];
			
			if (d > 6*60 && faixas[0])
				// para duração > 6h, não esquecer de descontar a multa do almoço
				dentro -= this.multaAlmoco;
				
			var restante = d - dentro; 
			var horario = restante + Math.max(faixas[1].ini, this.ultimaMarcacao);
			
			return ((restante >= 0) && (horario <= faixas[1].fim))
				? horario
				: null;
		}
	};
}

// configurações
var configs = [
	{
		nome: 'Tabela 0107 - Horário normal <span style="font-size: 60%">(norma 753/2011)</span>',
		flexivel: {ini: parseHHMM('09:00'), fim: parseHHMM('20:00')},
		almoco: {ini: parseHHMM('11:00'), fim: parseHHMM('16:00')},
		jornadaNormal: parseHHMM('07:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Tabela 0092 - Horário deslocado -1h',
		flexivel: {ini: parseHHMM('08:00'), fim: parseHHMM('19:00')},
		almoco: {ini: parseHHMM('10:00'), fim: parseHHMM('15:00')},
		jornadaNormal: parseHHMM('07:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Tabela 0117 - Horário deslocado +1h',
		flexivel: {ini: parseHHMM('10:00'), fim: parseHHMM('21:00')},
		almoco: {ini: parseHHMM('12:00'), fim: parseHHMM('17:00')},
		jornadaNormal: parseHHMM('07:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Tabela 0087 - Horário deslocado -2h',
		flexivel: {ini: parseHHMM('07:00'), fim: parseHHMM('18:00')},
		almoco: {ini: parseHHMM('10:00'), fim: parseHHMM('15:00')},
		jornadaNormal: parseHHMM('07:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Quarta-feira de cinzas',
		flexivel: {ini: parseHHMM('12:00'), fim: parseHHMM('20:00')},
		almoco: null,
		jornadaNormal: parseHHMM('04:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Tabela 0244 - Feriado municipal a partir de 16:00',
		uso: 'Usada na visita do Papa Francisco no dia 23/07/2013',
		flexivel: {ini: parseHHMM('08:00'), fim: parseHHMM('16:00')},
		almoco: null,
		jornadaNormal: parseHHMM('06:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Tabela 0136 - Feriado municipal até 12:00',
		uso: 'Usada na visita do Papa Francisco no dia 29/07/2013',
		flexivel: {ini: parseHHMM('12:00'), fim: parseHHMM('21:00')},
		almoco: null,
		jornadaNormal: parseHHMM('06:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Tabela 0251 - Feriado municipal a partir de 12:00',
		uso: 'Usada no jogo da Copa do Mundo FIFA 2014 no Maracanã no dia 15/06/2014',
		flexivel: {ini: parseHHMM('08:00'), fim: parseHHMM('12:00')},
		almoco: null,
		jornadaNormal: parseHHMM('03:00'),
		creditoMaximo: parseHHMM('01:00')
	},
	{
		nome: 'Tabelas 0114 e 0115 - Jogo do Brasil na Copa do Mundo FIFA 2014',
		uso: 'Usada nos jogos do Brasil na Copa do Mundo FIFA 2014',
		flexivel: {ini: parseHHMM('08:00'), fim: parseHHMM('16:00')},
		almoco: null,
		jornadaNormal: parseHHMM('04:00'),
		creditoMaximo: parseHHMM('02:00')
	},
	{
		nome: 'Tabela 107 <span style="font-size: 60%">(norma 1139/2008)</span>',
		uso: 'Revogada pela norma 753/2011 de 02/08/2011',
		flexivel: {ini: parseHHMM('09:00'), fim: parseHHMM('20:00')},
		almoco: {ini: parseHHMM('11:00'), fim: parseHHMM('16:00')},
		jornadaNormal: parseHHMM('07:00'),
		creditoMaximo: parseHHMM('02:30')
	},
	{
		nome: 'Tabela 107 <span style="font-size: 60%">(norma 1159/2006)</span>',
		uso: 'Revogada pela norma 1139/2008 de 23/12/2008',
		flexivel: {ini: parseHHMM('09:00'), fim: parseHHMM('19:30')},
		almoco: {ini: parseHHMM('11:00'), fim: parseHHMM('16:00')},
		jornadaNormal: parseHHMM('07:00'),
		creditoMaximo: parseHHMM('02:30')
	}
];

var custom;
(function loadCustom(){
	var jsonCustom = localStorage.getItem('powercatraca.custom');
	if (jsonCustom) {
		custom = JSON.parse(jsonCustom);
	} else {
		custom = {};
	}

	custom.nome = 'Personalizado...';
	custom.uso = '(clique nos campos para editar)';

	if (custom.flexivel == null) {
		custom.flexivel = configs[0].flexivel;
		if (custom.almoco == null)
			custom.almoco = configs[0].almoco;
	}

	if (custom.jornadaNormal == null)
		custom.jornadaNormal = configs[0].jornadaNormal;

	if (custom.creditoMaximo == null)
		custom.creditoMaximo = configs[0].creditoMaximo;
})();

configs.push(custom);

var config;
(function loadConfig(){
	var configNo = localStorage.getItem('powercatraca.config');
	try {
		if (configNo !== null)
			configNo = parseInt(configNo);
		else
			configNo = 0;
	} catch(e) {
		configNo = 0;
	}
	
	if (isNaN(configNo))
		configNo = 0;
		
	config = configs[configNo];
})();


function install(jFrequenciaSection) {

	var installStyle = (function() {
		var jStyle = $('<style id="pc" type="text/css"></style>').appendTo('head:first-child');
		return function(css) { jStyle.append(css + '\n'); }
	}());

	/* move todo o conteúdo do section para uma tabela nova dentro do section */
	var jFrequenciaTD = $('<table id="powercatraca" style="width: 100%; height: 100%; border-spacing: 0px;"><tr><td id="original"><table style="width: 100%; height: 100%; border-spacing: 0px;"><tr><td style="padding: 0px; vertical-align: top;"></td></tr><tr><td id="resultado" style="padding: 0px; vertical-align: top; height: 100%;"></td></tr><tr><td style="padding: 0px; vertical-align: bottom; text-align: right; cursor: pointer;"><span style="font-size: 20px; font-weight: 900; color: #108155; font-style: italic; letter-spacing: -1px;">powercatraca</span> <span style="font-size: 11px; font-weight: 100; color: #1B609B; vertical-align: 1em;">ultimate edition</span></td></tr></table></tr></table>')
		.appendTo(jFrequenciaSection)
		.find('td#original');
		
	jFrequenciaTD.find('td')
		.first()
		.append(jFrequenciaSection.children().not('table#powercatraca'));
		
	jFrequenciaTD.find('tr:last-child')
		.children('td')
		.attr('title', 'Versão: ' + release + ' (' + id + ')');

	installStyle('div#powercatraca.resultado { border-top: 1px solid #DFE3E8; }');
	installStyle('div#powercatraca.resultado table { width: 100%; text-align: center; border-collapse: separate; border-spacing: 2px; margin: 5px; }');
	installStyle('div#powercatraca.resultado th { background-color: AliceBlue; }');
	installStyle('div#powercatraca.resultado tbody { background-color: Snow; }');
	installStyle('.pcpos { color: RoyalBlue; }');
	installStyle('.pcneg { color: IndianRed; }');
	
	function getMarcacoes() {
		var skipnext = 0;

		return jFrequenciaTD
			.find('#frequencia_id ul')
			.children()
			.map(function() {
				var mul = 1;
				
				if ($(this).hasClass("F1") && skipnext < 1) {
					mul = -1;
					skipnext = 2;
				}
		
				var hhmm = $(this)
					.children('span')
					.contents()
					.filter(function() { return this.nodeType == Node.TEXT_NODE; })
					.map(function() { return $(this).text(); }).get()
		
				skipnext--;
				return mul * parseHHMM(hhmm);
			}).get();
	}
	
	function setMarcacoes(marcacoes) {
		var marknext = 0;
		var liNovos = $.map(marcacoes, function(x) {
			var hor = toHHMM(x).substring(1);
			if (x < 0)
				marknext = 2;
	
			if (marknext > 0) {
				marknext--;
				return '<li class="pontos F1"><span name="horaPonto">' + hor + '</span></li>';
			} else
				return '<li class="pontos"><span name="horaPonto">' + hor + '</span></li>';
		});

		jFrequenciaTD
			.find('#frequencia_id ul')
			.empty()
			.append(liNovos.join(''));
			
		installF1();
		refresh();

		salvaF1();
	}
	
	var refreshGrafico = function() {};
	
	function refresh() {
		// executar o algoritmo do banco
		var catraca = rodaCatraca(getMarcacoes());
	
		jFrequenciaTD.find('td#resultado').empty();
		
		if (catraca.dentro) {
			var jResultadoTBODY = $('<div id="powercatraca" class="resultado"><table><thead><tr><th></th><th>Horário</th><th style="width: 6em;">Crédito</th></tr></thead><tbody></tbody></table></div>')
				.appendTo(jFrequenciaTD.find('td#resultado'))
				.find('tbody');

			// pontos de interesse (por duração)
			var pontos = [
				{ duracao: config.jornadaNormal/2 - Math.min(15, catraca.duracaoAlmoco), label: 'Mínimo' },
				{ duracao: config.jornadaNormal - 15 },
				{ duracao: config.jornadaNormal },
				{ duracao: config.jornadaNormal + config.creditoMaximo }
			];
			
			// horário de 6h00 só é interessante se a jornada for maior
			if (config.jornadaNormal > parseHHMM('06:00'))
				pontos.push({ duracao: parseHHMM('06:00') });

			pontos.sort(function(a, b) {return a.duracao - b.duracao} );
    	
			// calcula label
			pontos.forEach(function(p) { if (p.label == null) p.label = (p.duracao/60|0) + 'h' + ('00' + (p.duracao%60)).slice(-2); });

			// pontos de interesse (por horário fixo)
			pontos.push({ label: 'Máximo', horario: config.flexivel.fim });
			pontos.push({ label: 'Agora',  horario: parseHHMM(new Date().toTimeString()) });

			var ultimoHorario = null;
			pontos.forEach(function(p) {
				var horario;
				
				if (p.duracao) {
					// quando é por duração ainda precisa calcular o horário de saída
					horario = catraca.getSaidaParaDuracao(p.duracao);
					if (ultimoHorario != null && p.horario == ultimoHorario)
						return;
						
					ultimoHorario = p.horario;
				} else
					// quando é fixo não precisa				
					horario = p.horario;
				
				// calcula o crédito se: i. existe horário e se é maior que a última marcação
				var credito = (horario && horario > catraca.ultimaMarcacao) ? catraca.getCredito(horario) : null;
				
				var tr;
				if (horario != null) {
					var fHorario = toHHMM(horario).slice(-5);
					var cCredito = (credito == null || credito < 0) ? 'pcneg' : 'pcpos';
					var fCredito = credito != null ?
						
						(credito != 0 ? toHHMM(credito) : '') : 'ausência';
					
					tr = '<tr><td>' + p.label + '</td><td>' + fHorario + '</td><td class="' + cCredito + '" >' + fCredito + '</td></tr>';
				
				} else {
					tr = '<tr><td>' + p.label + '</td><td colspan="2">&mdash;</td></tr>';
				}
			
				jResultadoTBODY.append(tr);
			});
		
		} else {
			var credito = catraca.getCredito();
			
			var cCredito = (credito < 0 ? 'pcneg' : 'pcpos');
			var fCredito = toHHMM(credito);
			var fMultaAlmoco = toHHMM(-catraca.multaAlmoco);
			
			if (credito == null) {
				cCredito = 'pcneg';
				fCredito = 'ausência';
			}
			
			$('<div id="powercatraca" class="resultado"><table><tbody></tbody></table></div>')
				.appendTo(jFrequenciaTD.find('td#resultado'))
				.find('tbody')
				.append('<tr><th scope="row">Crédito</th><td style="width: 6em;" class="' + cCredito + '" >' + fCredito + '</td>')
				.append('<tr><th scope="row">Desconto do almoço</th><td style="width: 6em;" class="pcneg">' + fMultaAlmoco + '</td>');
		}
		
		refreshGrafico();
	}
	
	function salvaF1() {
		var f1 = {
			data: new Date().toDateString(), 
			marcacoes: getMarcacoes()
		};

		if (Math.min.apply(Math, f1.marcacoes) < 0)
			localStorage['powercatraca.F1'] = JSON.stringify(f1);
		else
			localStorage.removeItem('powercatraca.F1');
	}

	// instala botões de F1
	function installF1() {
		installStyle('div#frequencia_id .F1btn { cursor: pointer; background: Gray; color: White; border: 1px solid WhiteSmoke; border-bottom: 1px solid DimGray; border-right: 1px solid DimGray; vertical-align: top; margin: 2px; padding: 1px; font-family: Sans-Serif; font-size: 5pt; }');
		installStyle('div#frequencia_id .F1btn:hover { color: LightGreen; }');
		installStyle('div#frequencia_id li.F1 .F1btn, div#frequencia_id .F1btn:active { color: Black; border: 1px solid DimGray; border-bottom: 1px solid WhiteSmoke; border-right: 1px solid WhiteSmoke; }');
		installStyle('div#frequencia_id li.F1 span { color: IndianRed; }');

		jFrequenciaTD
			.find('#frequencia_id ul')
			.children()
			.filter(':odd:not(:last-child)')
			.each(function() {
				var li = $(this);

				$('<span class="F1btn">F1</span>')
					.appendTo(li.find('span'))
					.on('click', function(e) {
						e.stopPropagation();
						if (li.hasClass('F1'))
							li.add(li.next()).removeClass('F1');
						else
							li.add(li.next()).addClass('F1');
		
						refresh();
						
						salvaF1();
					});
			});
	}

	installF1();

	(function installEditMarcacoes(){
		installEdit(jFrequenciaSection.find('#frequencia_id ul'),
			function() { return toHHMMs(getMarcacoes()); },
			function(s) { try { setMarcacoes(parseHHMMs(s)); } catch(e) { throw 'Marcações inválidas'; } }
		);
	})();

	installStyle('input.powercatraca { position: absolute; z-index: 1; top: 0; left: 0; width: 100%; }');
	installStyle('input.powercatraca.erro:focus { border: 1px solid red; ! important }');
	installStyle('span.powercatraca.erro { position: absolute; z-index: 100; color: Red; font-size: 75%; font-weight: 100; text-align: right; text-shadow: 1px 1px 1px Gray, 0 0 1em White, 0 0 0.2em White; background: none; }');
	
	function installEdit(j, get, set) { 
		j.click(function() {
			// salva position do pai
			var position = j.css('position');
			
			// o pai do INPUT tem que ser relative... para que o INPUT seja absolute
			j.css('position', 'relative');
	
			var initial = get();
			
			// cria o INPUT (com texto e foco)
			var jINPUT = $('<input class="powercatraca" type="text" style="height: 100%;"/>')
				.appendTo(j)
				.val(initial)
				.focus()
				.click(function(e) { e.stopPropagation(); })
				.keyup(function(e) {
					if (jErroSPAN != null) {
						jErroSPAN.remove();
						jINPUT.removeClass('erro');
					}
					jErroSPAN = null;
					
					if (e.keyCode == 27) // ESC
						return uninstallEditorDeMarcacoes();
						
					if (e.keyCode == 13) {
						try {
							set(jINPUT.val(), j);
							uninstallEditorDeMarcacoes();
						} catch (e) { reportErroDeMarcacao(e); }
					}
				})
				.blur(function() {
					try {
						set(jINPUT.val(), j);
					} catch (e) { reportErroDeMarcacao(e); }
					uninstallEditorDeMarcacoes();
				});
			
			var jErroSPAN = null;
			function reportErroDeMarcacao(e) {
				if (jErroSPAN == null) {
					jErroSPAN = $('<span class="powercatraca erro"/>')
						.appendTo(j)
						.css({
							left: 10,
							width: jINPUT.outerWidth() - 20,
							top: jINPUT.outerHeight(false) - 20,
							height: 15
						});
					
					jINPUT.addClass('erro');
				}
				
				jErroSPAN.empty().append(e);
			}
			
			function uninstallEditorDeMarcacoes() {
				jINPUT.remove();
				
				// caso haja mensagem de erro, removê-la só depois de um tempo
				setTimeout(function(){
					if (jErroSPAN != null) jErroSPAN.remove();
					jErroSPAN = null;
					j.css('position', position);
				}, jErroSPAN != null ? 2000 : 0);
			}
		});
	}

	(function painel() {
		installStyle('.lista { padding: 4px; background: #ffffff; background: -moz-linear-gradient(top, #ffffff 0%, #f3f3f3 50%, #ededed 51%, #ffffff 100%); background: -webkit-gradient(linear, left top, left bottom, color-stop(0%,#ffffff), color-stop(50%,#f3f3f3), color-stop(51%,#ededed), color-stop(100%,#ffffff)); background: -webkit-linear-gradient(top, #ffffff 0%,#f3f3f3 50%,#ededed 51%,#ffffff 100%); background: -o-linear-gradient(top, #ffffff 0%,#f3f3f3 50%,#ededed 51%,#ffffff 100%); background: -ms-linear-gradient(top, #ffffff 0%,#f3f3f3 50%,#ededed 51%,#ffffff 100%); background: linear-gradient(to bottom, #ffffff 0%,#f3f3f3 50%,#ededed 51%,#ffffff 100%); filter: progid:DXImageTransform.Microsoft.gradient( startColorstr="#ffffff", endColorstr="#ffffff",GradientType=0 ); }');
		installStyle('.lista.custom { background: #ebe9f9; background: -moz-linear-gradient(top, #ebe9f9 0%, #d8d0ef 50%, #cec7ec 51%, #c1bfea 100%); background: -webkit-gradient(linear, left top, left bottom, color-stop(0%,#ebe9f9), color-stop(50%,#d8d0ef), color-stop(51%,#cec7ec), color-stop(100%,#c1bfea)); background: -webkit-linear-gradient(top, #ebe9f9 0%,#d8d0ef 50%,#cec7ec 51%,#c1bfea 100%); background: -o-linear-gradient(top, #ebe9f9 0%,#d8d0ef 50%,#cec7ec 51%,#c1bfea 100%); background: -ms-linear-gradient(top, #ebe9f9 0%,#d8d0ef 50%,#cec7ec 51%,#c1bfea 100%); background: linear-gradient(to bottom, #ebe9f9 0%,#d8d0ef 50%,#cec7ec 51%,#c1bfea 100%); filter: progid:DXImageTransform.Microsoft.gradient( startColorstr="#ebe9f9", endColorstr="#c1bfea",GradientType=0 ); }');
		installStyle('.lista.custom table#horarios td td { cursor: pointer; position: relative; }');
		installStyle('.lista.custom table#horarios td td input { position: absolute; z-index: 1; top: 0px; left: 0px; width: 100%; height: 100%; border: none; padding: 0px; box-shadow: none;}');
		installStyle('.lista.selecionado { background: #1e5799; background: -moz-linear-gradient(top, #1e5799 0%, #2989d8 50%, #207cca 51%, #7db9e8 100%); background: -webkit-gradient(linear, left top, left bottom, color-stop(0%,#1e5799), color-stop(50%,#2989d8), color-stop(51%,#207cca), color-stop(100%,#7db9e8)); background: -webkit-linear-gradient(top, #1e5799 0%,#2989d8 50%,#207cca 51%,#7db9e8 100%); background: -o-linear-gradient(top, #1e5799 0%,#2989d8 50%,#207cca 51%,#7db9e8 100%); background: -ms-linear-gradient(top, #1e5799 0%,#2989d8 50%,#207cca 51%,#7db9e8 100%); background: linear-gradient(to bottom, #1e5799 0%,#2989d8 50%,#207cca 51%,#7db9e8 100%); filter: progid:DXImageTransform.Microsoft.gradient( startColorstr="#1e5799", endColorstr="#7db9e8",GradientType=0 ); }');
		installStyle('.lista div#nome { font-weight: bold; }');
		installStyle('.lista.selecionado div#nome { font-weight: bold; color: White; text-shadow: 1px 1px 2px black, 0 0 1em blue, 0 0 0.2em blue; }');
		installStyle('.lista table#horarios table { margin: 2px; margin-left: 10px; border-collapse: separate; border-spacing: 2px; }');
		installStyle('.lista table#horarios table th { background: AliceBlue; text-align: left; width: 10em; padding-left: 10px; }');
		installStyle('.lista table#horarios table td { background: Snow; text-align: center; }');
		installStyle('.lista table#horarios table:nth-child(1) td { width: 8em; }');
		installStyle('.lista table#horarios table:nth-child(2) td { width: 4em; }');
		installStyle('.lista div#uso { font-style: italic; font-size: 80%; color: rgb(+70%, +70%, +70%); height: 1.2em; }');
		installStyle('.lista.selecionado div#uso { color: rgb(+10%, +10%, +10%); }');
		installStyle('.lista.custom div#uso { color: rgb(+10%, +10%, +10%); }');

		function expandePainel() {
			// a flutuação é sobre o TD que fica por fora da section de marcações
			var jFlutuadorTD = jFrequenciaSection.closest('td');

			var safe = {			
				style: jFlutuadorTD.attr('style'),
				position: jFlutuadorTD.position(),
				height: jFlutuadorTD.height(),
				width: jFlutuadorTD.width()
			};
			
			jFlutuadorTD.attr('safe', JSON.stringify(safe));
			
			// a partir daqui começa a flutuar
			jFlutuadorTD.css({
				position: 'absolute',
				top: safe.position.top,
				left: safe.position.left,
				height: safe.height,
				width: safe.width,
				'z-index': 2100
			});		

			var jExpansaoTD = $('<td style="width: 0px; padding: 0px; vertical-align: top; box-sizing: padding-box;"><div style="width: 0; height: 100%; overflow: hidden"/></td>')
				.insertBefore(jFlutuadorTD.find('td#original'));

			// trocando os parents para que sejam absolutos
			jExpansaoTD
				.parentsUntil(jFlutuadorTD)
				.each(function() {
					var t = $(this);
					var safe = {
						style: t.attr('style'),
						width: t.width(),
						height: t.height()
					};
					t.attr('safe', JSON.stringify(safe));
					t.css({
						width: safe.width + 'px !important',
						height: safe.height + 'px !important'
					});
				});
			
		
			// injetando <tr> antes da <tr> do <td> para que a
			// seção "Meus Contatos" não suba no momento em que o TD flutuar
			$('<tr></tr>')
				.css({
					padding: 0,
					height: safe.height
				})
				.insertBefore(jFlutuadorTD.parent());
			
			var dimExpansao = {
				width: 800, 
				height: 500,
			};
			
			dimExpansao.deltaHeight = dimExpansao.height - jFlutuadorTD.find('td#original').outerHeight(false);

			// novo TD que vai receber o conteúdo da expansão
			// repare que ele ***não é*** irmão do TD flutuador (que está por fora),
			// mas do TD das marcações (que está dentro da section de marcações)
			jExpansaoTD
				.parentsUntil(jFlutuadorTD)
				.each(function() {
					$(this).stop().animate({
						width: '+=' + dimExpansao.width,
						height: '+=' + dimExpansao.deltaHeight
					});
				});		
			
			jFlutuadorTD.stop().animate({
				left: '-=' + dimExpansao.width,
				width: '+=' + dimExpansao.width,
				height: '+=' + dimExpansao.deltaHeight
			}, function() {
				desenhaAlca(Math.PI);
			});

			jExpansaoTD.stop().animate({
				width: dimExpansao.width,
				'padding-right': 4, // para garantir um afastamento
				height: dimExpansao.height
			});

			// expande o div interno para não atrapalhar a animação
			var jExpansaoDIV = jExpansaoTD.children('div');
			jExpansaoDIV.css({height: dimExpansao.height}).stop().animate({
				width: dimExpansao.width - 4 // do padding-right?
				});
				
			// em TBODY são introduzidas as linhas
			var jExpansaoTBODY = $('<table style="border-collapse: collapse;"><tbody></tbody></table>')
				.appendTo(jExpansaoDIV)
				.css({width: dimExpansao.width - 4, height: dimExpansao.height})
				.find('tbody');

			var jHandleCANVAS = $('<tr><td style="padding: 0px; line-height: 0px; text-align: center;"><canvas id="handle2" width="30px" height="5px" style="cursor: pointer;"></canvas></td></tr>')
				.appendTo(jExpansaoTBODY)
				.find('canvas#handle2');
			
			var context2d = jHandleCANVAS.get()[0].getContext('2d');
			context2d.translate(15, 2.5);
			context2d.fillStyle = 'Gray';
			desenhaSetaHorizontal(0);
			
			function desenhaSetaHorizontal(angulo) {
				context2d.clearRect(-15, -2.5, 30, 5);
				context2d.save();
				context2d.rotate(angulo);
				context2d.beginPath();
				context2d.moveTo(-15, -2.5);
				context2d.lineTo(0, 2.5);
				context2d.lineTo(15, -2.5);
				context2d.fill();
				context2d.restore();
			}
						
			function slideUp(jTBODY) { 
				criaGrafico();
				
				var jTopDIV = jTBODY.children('tr').first().children('td').children('div');
				var jBottomDIV = jTBODY.children('tr').last().children('td').children('div');
				
				jTopDIV.animate({height: 0}, function(){$(this).closest('tr').remove();});
				jBottomDIV.animate({height: jTBODY.closest('div').outerHeight(false) - 5}, function() {desenhaSetaHorizontal(0);});
			}
			
			function slideDown(jTBODY) {
				criaConfig();
				
				var jTopDIV = jTBODY.children('tr').first().children('td').children('div');
				var jBottomDIV = jTBODY.children('tr').last().children('td').children('div');
				
				jBottomDIV.animate({height: 0}, function(){$(this).closest('tr').remove(); refreshGrafico = function(){}; });
				jTopDIV.animate({height: jTBODY.closest('div').outerHeight(false) - 5}, function() {desenhaSetaHorizontal(Math.PI);});
			}
			
			var up = true;
			jHandleCANVAS.click(function() {
				var jTBODY = $(this).closest('tbody');
				
				if (up = !up)
					slideUp(jTBODY);
				else
					slideDown(jTBODY);
			});
			
			function criaConfig() {
				var jListaConfigDIV = $('<tr><td style="padding: 0px"><div style="width: 100%; height: 0px; overflow-y: scroll; margin: 0px;"/></td></tr>')
					.prependTo(jExpansaoTBODY)
					.find('div');
	
				function HHMM(x) { return toHHMM(x).slice(-5); }
				function intervalo(x) { return HHMM(x.ini) + ' &ndash; ' + HHMM(x.fim); }
	
				var format = {
					flexivel: function (c) { return intervalo(c.flexivel); },
					almoco: function(c) { return c.almoco ? intervalo(c.almoco) : 'não há'; },
					jornadaNormal: function (c) { return HHMM(c.jornadaNormal); },
					creditoMaximo: function (c) { return HHMM(c.creditoMaximo); }
				};
	
				function addConfig(i) {
					var c = configs[i];
					var fUso = c.uso ? c.uso : '';
	
					return $('<div class="lista"/>')
						.appendTo(jListaConfigDIV)
						.append('<div id="nome">' + c.nome + '</div>')
						.append('<table id="horarios"><tr><td><table><tr><th scope="row">Horário flexível</th><td id="flexivel">' + format.flexivel(c) + 
								'</td></tr><tr><th scope="row">Almoço</th><td id="almoco">' + format.almoco(c) + '</td></tr></table></td>' +
								'<td><table><tr><th scope="row">Jornada</th><td id="jornadaNormal">' + format.jornadaNormal(c) + '</td></tr><tr>' +
								'<th scope="row">Crédito máximo</th><td id="creditoMaximo">' + format.creditoMaximo(c) + '</td></tr></table></td></tr></table>')
						.append('<div id="uso">' + fUso + '</div>')
						.addClass(c == config ? 'selecionado' : null)
						.on('click', function(){
							jListaConfigDIV
								.children('div.lista')
								.removeClass('selecionado')
							;
	
							$(this).addClass('selecionado');
							config = c;
							localStorage.setItem('powercatraca.config', i);
							refresh();
						});
				}
	
				var jCustomDIV;
				for (var i in configs) {
					jCustomDIV = addConfig(i);
				}
	
				// a configuração personalizada é sempre a última
				jCustomDIV.addClass('custom');
	
				function customChanged() {
							
					var jsonCustom = JSON.stringify(custom);
					localStorage.setItem('powercatraca.custom', jsonCustom);

					if (custom == config)
						refresh();
				}
				
				// love javascript (see below)
				var set = {
					flexivel: function (novo, hTD) {
						try {
							var n = parseHHMMs(novo);
							custom.flexivel = {ini: n[0], fim: n[1]};
							hTD.empty().append(format.flexivel(custom));
							customChanged();
						} catch (e) { throw 'x'; }
					},
					almoco: function(novo, hTD) {
						try {
							custom.almoco = null;
							if (novo != '') {
								var n = parseHHMMs(novo);
								custom.almoco = {ini: n[0], fim: n[1]};
							}
							hTD.empty().append(format.almoco(custom));
							customChanged();
						} catch (e) { throw 'x'; }
					},
					jornadaNormal:  function (novo, hTD) {
						try {
							var n = parseHHMMs(novo);
							custom.jornadaNormal = n[0];
							hTD.empty().append(format.jornadaNormal(custom));
							customChanged();
						} catch (e) { throw 'x'; }
					},
					creditoMaximo: function (novo, hTD) {
						try {
							var n = parseHHMMs(novo);
							custom.creditoMaximo = n[0];
							hTD.empty().append(format.creditoMaximo(custom));
							customChanged();
						} catch (e) { throw 'x'; }
					}
				};
	
				var get = {
					flexivel: function () { return toHHMMs([custom.flexivel.ini, custom.flexivel.fim]); },
					almoco: function() { return custom.almoco && toHHMMs([custom.almoco.ini, custom.almoco.fim]); },
					jornadaNormal: function () { return toHHMMs([custom.jornadaNormal]); },
					creditoMaximo: function () { return toHHMMs([custom.creditoMaximo]); }
				};
	
				jCustomDIV.find('table#horarios td td').each(function() {
					installEdit($(this), get[this.id], set[this.id]);
				});
			}
			
			criaGrafico();
			function criaGrafico() {
				var jGraficoDIV = $('<tr><td style="padding: 0px; vertical-align: middle"><div style="width: 100%; position: relative;"><div style="font-size: 40px; font-weight: 900; font-family: Arial; text-align: center; line-height: 1em; height: 1em; margin-top: -0.5em; position: absolute; top: 50%; width: 100%;">Carregando gráfico...</div></div></td></tr>')
					.css({height: dimExpansao.height - 5})
					.appendTo(jExpansaoTBODY)
					.children('td').children('div');

				var define0 = define;

				$.ajax({
					url: 'https://cdn.rawgit.com/HumbleSoftware/Flotr2/master/flotr2.js',
					dataType: "script",
					cache: true,

					// em algum momento a intranet introduziu uma nova lib que cria uma função "define"
					// (v. https://groups.google.com/forum/#!topic/flotr2/t8amnDI6dDQ)
					beforeSend: function() {
						if (typeof module === 'undefined' && typeof define === 'function' && typeof define.amd  === 'object') {
							define = undefined;
						}
						return true;
					},

					// restaura função "define"
					complete: function() { define = define0; },

					success: function() {
					refreshGrafico = function() {
					var marcacoes = getMarcacoes();
					var saida = marcacoes.length % 2 == 0 ? marcacoes.pop() : null;
					
					var catraca = rodaCatraca(marcacoes);
				
					if (!catraca.dentro)
						return;
						
					// pontos de interesse (por duração)
					var pontos = [
						{ duracao: config.jornadaNormal/2 - Math.min(15, catraca.duracaoAlmoco), label: 'Mínimo' },
						{ duracao: config.jornadaNormal - 15, label: 'inicio do zero' },
						{ duracao: config.jornadaNormal, label: 'fim do zero' },
						{ duracao: config.jornadaNormal + config.creditoMaximo, label: 'crédito máximo' }
					];
		
					// horário de 6h00 só é interessante se a jornada for maior
					if (config.jornadaNormal > parseHHMM('06:00')) {
						var duracao = parseHHMM('06:00');
						var horario = catraca.getSaidaParaDuracao(duracao);
						
						pontos.push({ horario: horario, label: '6h00' });
						pontos.push({ horario: horario+1, label: '6h01', subtrai: 1 });
						//pontos.push({ horario: horario +(60 - catraca.duracaoAlmoco), label: 'fim do prejuizo' }); //fim do prejuízo
						pontos.push({ duracao: parseHHMM('06:01')+Math.min(15, catraca.duracaoAlmoco), label: 'fim do prejuizo', subtrai: 1 });
					}
					
					// pontos de interesse (por horário fixo)
					pontos.push({ label: 'Último', horario: catraca.ultimaMarcacao+1 });
					pontos.push({ label: 'Máximo', horario: config.flexivel.fim });

					// quando é por duração ainda precisa calcular o horário de saída
					pontos.forEach(function(p) { if (p.horario == null) p.horario = catraca.getSaidaParaDuracao(p.duracao); })
					// calcula o crédito se: i. existe horário e se é maior que a última marcação
					pontos.forEach(function(p) { if (p.horario && p.horario > catraca.ultimaMarcacao) p.credito = catraca.getCredito(p.horario); });

					pontos = pontos.filter(function(p) { if (p.horario != null && p.credito != null) return p; });
					pontos.sort(function(a, b) { return a.horario - b.horario; });
					
					pontos.filter(function(p) { if (typeof p.subtrai == 'number') return p; }).forEach(function(p){p.horario-=p.subtrai; p.credito-=p.subtrai;});
					
					var all = {
						x: pontos.map(function(p) { return p.horario; }),
						y: pontos.map(function(p) { return p.credito; })
					};
						
					var agora = parseHHMM(new Date().toTimeString());
					var creditoAgora = catraca.getCredito(agora);
						all.x.push(agora);
					if (creditoAgora != null)
						all.y.push(creditoAgora);

					var creditoSaida = null;
					if (saida != null) {
						creditoSaida = catraca.getCredito(saida);
						all.x.push(saida);
						if (creditoSaida != null)
							all.y.push(creditoSaida);
					}

					function unique(a, c) {
						if (a.indexOf(c) < 0) a.push(c);
						return a;
					}
					function natural(a, b) { return a-b; }

					
					all.x = all.x.sort(natural).reduce(unique, []);
					all.y = all.y.sort(natural).reduce(unique, []);
					
					var limites = {
						x: {
							min: Math.min.apply(Math, all.x),
							max: Math.max.apply(Math, all.x)
						},
						y: {
							min: Math.min.apply(Math, all.y),
							max: Math.max.apply(Math, all.y)
						}
					}
					
					limites.x.range = limites.x.max - limites.x.min;
					limites.y.range = limites.y.max - limites.y.min;
					
					var rotulos = ['negativo', 'zero', 'positivo', 'prejuízo', 'gratuito'];
					var series = [[], [], [], [], []];
					
					var ultimo, creditoMaximo = -24*60;
					for(var i = limites.x.min; i <= limites.x.max; i++) {
						var horario = i;
						var credito = catraca.getCredito(horario);
						
						if (credito != null) {
							if (ultimo != null) {
								var label;
														
								if (ultimo.credito < creditoMaximo || credito < creditoMaximo) {
									label = rotulos.indexOf('prejuízo');
								} else if (ultimo.credito == 0 && credito == 0) {
									label = rotulos.indexOf('zero');
								} else if (ultimo.credito == credito) {
									label = rotulos.indexOf('gratuito');
								} else if (ultimo.credito <= 0 && credito <= 0) {
									label = rotulos.indexOf('negativo');
								} else if (ultimo.credito >= 0 && credito >= 0) {
									label = rotulos.indexOf('positivo');
								}

								if (series[label].length > 0) {
									var ultimoPonto = series[label].slice(-1)[0];
									if (ultimoPonto[0] != ultimo.horario || ultimoPonto[1] != ultimo.credito) {
										series[label].push([(ultimo.horario + horario)/2, null]);
										series[label].push([ultimo.horario, ultimo.credito]);
									}
								} else {
									series[label].push([ultimo.horario, ultimo.credito]);
								}
								series[label].push([horario, credito]);
							}
						
							ultimo = { horario: horario, credito: credito };
							creditoMaximo = Math.max(creditoMaximo, credito);
						}
					}
					
					var cores = ['red', 'green', 'blue', 'black', 'green'];
					series = series.map(function(p, i) {
						return {
							data: p,
							label: rotulos[i],
							color: cores[i]
							};
					});
					
					
					function markerLabelFormatter(n) {
						return toHHMM(n.x).slice(-5) + ": " + (n.y != null ? toHHMM(n.y) : 'ausência');
					}
					
					series.push({
						data: [[agora, creditoAgora]],
						label: 'agora',
						color: 'DarkKhaki',
						lines: { show: false },
						points: { show: true, radius: 5, fillColor: '#E2DD9F' },
						markers: { show: true, labelFormatter: markerLabelFormatter, position: 'rb', fill: true, stroke: true, fillOpacity: 0.9 }
					});
					
					if (saida != null) {
						series.push({
							data: [[saida, creditoSaida]],
							label: 'saída',
							color: 'purple',
							lines: { show: false },
							points: { show: true, radius: 5, fillColor: 'white', fillOpacity: 0.9 },
							markers: { show: true, labelFormatter: markerLabelFormatter, position: 'rb', fill: true, stroke: true, fillOpacity: 0.9 }
						});
					}
					
					// apaga mensagem, apaga definições de fonte e atribui tamanho fixo ao div
					// (porque flotr2 não gosta de tamanho relativo)
					jGraficoDIV
						.html('')
						.attr('style', '')
						.css({
							width: jGraficoDIV.parent().width(),
							height: jGraficoDIV.parent().height()
						});

					var chart = Flotr.draw(jGraficoDIV.get()[0], series, {
						grid: {
							backgroundColor: 'White'
						},
						xaxis: {
							tickFormatter: function(n) {return '<span style="display: block; -webkit-transform: rotate(-90deg); -moz-transform: rotate(-90deg);">' + toHHMM(n).slice(-5) + '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>';},
							min: limites.x.min - limites.x.range/20,
							max: limites.x.max + limites.x.range/20,
							ticks: all.x, margin: 40
						},
						yaxis: {
							tickFormatter: function(n) {return '<span class="' + (n < 0 ? 'pcneg' : 'pcpos') + '">' + toHHMM(n) + '</span>';},
							min: limites.y.min - limites.y.range/20,
							max: limites.y.max + limites.y.range/20,
							ticks: all.y
						},
						legend: { position: 'se' },
						mouse: {
							track: true, trackAll: true,
							position: 'se',
							relative: true,
							lineColor: 'purple',
							trackFormatter: markerLabelFormatter,
							sensibility: 1
						},
						crosshair: { mode: 'xy' },
						//selection: { mode: 'x' }
					});
					}
					
					refreshGrafico();
				}});
			}
		}
	
		function contraiPainel() {
			refreshGrafico = function() {}
			
			// a flutuação é sobre o TD que fica por fora da section de entrada
			var jFlutuadorTD = jFrequenciaSection.closest('td');
			var jExpansaoTD = jFrequenciaTD.parent().children('td#alca').next();

			// vamos zerar o tamanho do DIV interno também, para não atrapalhar a animação
			jExpansaoTD.children('div')
				.css({width: jExpansaoTD.children('div').outerWidth()})
				.stop().animate({width: 0});
				
			jExpansaoTD.stop().animate({
				width: 0,
				'padding-right': 0
			}, function() {
				jExpansaoTD.remove();
			});
			
			jExpansaoTD
				.parentsUntil(jFlutuadorTD)
				.each(function() {
					var t = $(this);
					var safe = JSON.parse(t.attr('safe'));
					t.stop().animate({
						width: safe.width,
						height: safe.height
					}, function() {
						t
							.removeAttr('style')
							.attr('style', safe.style);
					});
				});
			
			var safe = JSON.parse(jFlutuadorTD.attr('safe'));
		
			jFlutuadorTD.stop().animate({
				left: safe.position.left,
				width: safe.width,
				height: safe.height
			}, function() {
				jFlutuadorTD
					.removeAttr('style')
					.attr('style', safe.style)
					// remove <tr> injetado
					.parent()
					.prev()
					.remove();
				
				desenhaAlca(0);
			});
		}
		
		var expandido = false;
		
		var ctxAlca = $('<td id="alca" style="width: auto; vertical-align: bottom; padding: 0px;"><canvas width="8px" height="8px" style="cursor: pointer;"></canvas></td>')
			.insertBefore(jFrequenciaTD)
			.children('canvas')
			.click(function() {
				if (expandido = !expandido)
					expandePainel();
				else
					contraiPainel();
			})
			.get()[0].getContext('2d');

		ctxAlca.translate(4, 4);
		ctxAlca.fillStyle = 'Gray';
		
		function desenhaAlca(angulo) {
			ctxAlca.clearRect(-4, -4, 8, 8);
			ctxAlca.save();
			ctxAlca.rotate(angulo);
			ctxAlca.beginPath();
			ctxAlca.moveTo(-4, -4);
			ctxAlca.lineTo(-4,  4);
			ctxAlca.lineTo( 4,  4);
			ctxAlca.fill();
			ctxAlca.restore();
		}
		desenhaAlca(0);
	})();
	
	(function loadF1(){
		var jsonF1 = localStorage['powercatraca.F1'];
		localStorage.removeItem('powercatraca.F1');	
	
		try {	
			var f1 = JSON.parse(jsonF1);
			if (f1 && f1.data == new Date().toDateString()) {
				var marcacoesSalvas = f1.marcacoes;
				var marcacoes = getMarcacoes();
			
				for (var i = 0; i < Math.min(marcacoes.length, marcacoesSalvas.length); i++) {
					if (Math.abs(marcacoes[i]) == Math.abs(marcacoesSalvas[i]))
						marcacoes[i] = marcacoesSalvas[i];
					else
						break;
				}
			
				setMarcacoes(marcacoes);
			}
		} catch(e) { /* ignora e pronto */ }
	})();

	refresh();
}

if (window.jQuery) {
	var jFrequenciaSection = $('div#frequencia_id').closest('section');

	if (jFrequenciaSection.length > 0 && $('style#pc').length == 0) {
	
		install(jFrequenciaSection);
	}
}
