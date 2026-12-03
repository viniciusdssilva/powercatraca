import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { AppState, Linking } from 'react-native';

import JourneyScreen from '@/components/journey-screen';
import { schedules } from '@/domain/journey';
import type { PortalViewProps } from '@/portal/portal-view.types';
import {
  loadScheduleSettings,
  saveDayMarks,
  saveScheduleSettings,
} from '@/storage/journey-storage';
const mockStorage = new Map<string, string>();
jest.mock('@/storage/local-storage', () => ({
  readLocal: (key: string) => mockStorage.get(key) ?? null,
  writeLocal: (key: string, value: string) => mockStorage.set(key, value),
  removeLocal: (key: string) => mockStorage.delete(key),
}));

beforeEach(() => {
  mockStorage.clear();
});

test('restaura o preset correspondente a uma antiga tabela personalizada equivalente', () => {
  mockStorage.set(
    'schedule',
    JSON.stringify({
      active: 'custom',
      custom: {
        flexStart: '11:00',
        flexEnd: '22:00',
        lunchStart: '13:00',
        lunchEnd: '18:00',
        journey: '07:00',
        credit: '02:00',
      },
    }),
  );
  expect(loadScheduleSettings()).toMatchObject({ active: { id: '0127' }, custom: null });
});

jest.mock('@expo/ui', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Pressable, Text, View } =
    jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Button: ({
      label,
      onPress,
      disabled,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
    }) => (
      <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
    Host: ({ children }: PropsWithChildren) => <View>{children}</View>,
    Picker: Object.assign((props: object) => createElement('Picker', props), { Item: () => null }),
    Slider: () => null,
  };
});

jest.mock('@expo/ui/community/datetime-picker', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return { DateTimePicker: (props: object) => createElement('DateTimePicker', props) };
});

jest.mock('@/portal/portal-view', () => {
  const { Pressable, Text, View } =
    jest.requireActual<typeof import('react-native')>('react-native');
  const { PortalSequenceError } =
    jest.requireActual<typeof import('@/portal/cedserj')>('@/portal/cedserj');
  return {
    PortalView: ({
      requestId,
      day,
      interactive,
      onMarks,
      onFailure,
      onLogin,
      onCancel,
    }: PortalViewProps) => (
      <View>
        <Text>{day}</Text>
        {interactive ? <Text>Formulário oficial</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onLogin(requestId);
          }}>
          <Text>Simular login exigido</Text>
        </Pressable>
        {interactive ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onCancel(requestId);
            }}>
            <Text>Fechar formulário</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onFailure(requestId);
          }}>
          <Text>Simular falha</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onFailure(requestId, new PortalSequenceError(['12:26', '13:57']));
          }}>
          <Text>Simular sequência ambígua</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onMarks(requestId, day, [540, 720, 780]);
          }}>
          <Text>Simular resposta</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onMarks(requestId, day, []);
          }}>
          <Text>Simular dia vazio</Text>
        </Pressable>
      </View>
    ),
  };
});

test('mantém Crédito máximo com a largura dos demais campos em telas estreitas', async () => {
  await render(<JourneyScreen />);
  expect(await screen.findByText('Sua tabela de horário')).toBeOnTheScreen();
  const grid = screen.getByTestId('schedule-fields');
  for (const width of [300, 580]) {
    await fireEvent(grid, 'layout', { nativeEvent: { layout: { width } } });
    const firstFieldStyle: unknown = screen.getByTestId('schedule-field-flexStart').props.style;
    const creditFieldStyle: unknown = screen.getByTestId('schedule-field-credit').props.style;
    expect(firstFieldStyle).toMatchObject({ width: expect.any(Number) });
    expect(creditFieldStyle).toEqual(firstFieldStyle);
  }
});

test('usa teclado numérico nos campos da tabela e formata horas durante a edição', async () => {
  await render(<JourneyScreen />);
  for (const label of [
    'Início flexível',
    'Fim flexível',
    'Início almoço',
    'Fim almoço',
    'Jornada',
    'Crédito máximo',
  ]) {
    expect(screen.getByLabelText(label)).toHaveProp('keyboardType', 'number-pad');
  }
  const end = screen.getByLabelText('Fim flexível');
  for (const [typed, displayed] of [
    ['2', '2'],
    ['23', '23'],
    ['235', '23:5'],
    ['23:59', '23:59'],
    ['23:5', '23:5'],
    ['23:', '23'],
    ['2', '2'],
    ['', ''],
    ['0000', '00:00'],
  ]) {
    await fireEvent.changeText(end, typed);
    expect(end).toHaveProp('value', displayed);
  }
});

test('reconhece qualquer tabela predefinida digitada e exibe salvar apenas nas edições personalizadas', async () => {
  await render(<JourneyScreen />);
  const picker = screen.getByLabelText('Tabela de horário');
  const save = { name: 'Salvar tabela personalizada' };
  const start = screen.getByLabelText('Início flexível');
  expect(screen.queryByRole('button', save)).toBeNull();
  expect(screen.queryByText(/Os valores correspondem à tabela/)).toBeNull();

  await fireEvent(picker, 'valueChange', 'custom');
  await fireEvent.changeText(start, '0930');
  expect(screen.getByRole('button', save)).toBeOnTheScreen();
  expect(screen.queryByText(/Os valores correspondem à tabela/)).toBeNull();
  await fireEvent.changeText(start, '0900');
  expect(screen.queryByRole('button', save)).toBeNull();
  expect(picker).toHaveProp('selectedValue', '0107');
  expect(screen.getByText('Os valores correspondem à tabela 0107')).toBeOnTheScreen();
  await fireEvent(start, 'blur');
  expect(screen.queryByText(/Os valores correspondem à tabela/)).toBeNull();

  await fireEvent.changeText(start, '1100');
  await fireEvent.changeText(screen.getByLabelText('Fim flexível'), '2200');
  await fireEvent.changeText(screen.getByLabelText('Início almoço'), '1300');
  expect(screen.getByRole('button', save)).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Fim almoço'), '1800');
  expect(screen.queryByRole('button', save)).toBeNull();
  expect(picker).toHaveProp('selectedValue', '0127');
  expect(screen.getByText('Os valores correspondem à tabela 0127')).toBeOnTheScreen();
  expect(loadScheduleSettings().active.id).toBe('0127');
  expect(loadScheduleSettings().custom).toBeNull();

  await fireEvent(picker, 'valueChange', '0117');
  expect(picker).toHaveProp('selectedValue', '0117');
  expect(screen.queryByText(/Os valores correspondem à tabela/)).toBeNull();
  expect(screen.queryByRole('button', save)).toBeNull();
});

test('abertura e alternância de apps mantêm a jornada do dia à vista', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 17) });
  const subscribe = jest.spyOn(AppState, 'addEventListener');
  try {
    saveDayMarks('2026-12-02', { marks: [660, 780, 840], official: null, source: 'manual' });
    saveScheduleSettings({ active: schedules[3], custom: null });
    await render(<JourneyScreen />);
    const titleStyle = { color: '#1E428B', fontSize: 22, fontWeight: '700' } as const;
    expect(screen.getByRole('header', { name: 'Marcações' })).toHaveStyle(titleStyle);
    expect(screen.getByRole('header', { name: 'Sua tabela de horário' })).toHaveStyle(titleStyle);
    expect(screen.getByRole('header', { name: 'Jornadas' })).toBeOnTheScreen();
    expect(screen.getByDisplayValue('11:00 13:00 14:00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo negativo acima de uma hora')).toHaveTextContent('🫪');
    expect(screen.getByDisplayValue('22:00')).toBeOnTheScreen();
    expect(screen.queryByText('Aguardando marcações')).toBeNull();
    expect(screen.queryByText('Simular resposta')).toBeNull();

    const onChange = subscribe.mock.calls.find(([event]) => event === 'change')?.[1];
    if (!onChange) throw new Error('Observador de estado do app ausente.');
    for (const state of ['inactive', 'background', 'active'] as const) {
      await act(() => {
        onChange(state);
      });
      expect(screen.getByDisplayValue('11:00 13:00 14:00')).toBeOnTheScreen();
      expect(screen.getByText('Jornada em andamento')).toBeOnTheScreen();
    }
    jest.setSystemTime(new Date(2026, 11, 2, 17, 55));
    await fireEvent.press(screen.getByTestId('journey-header'));
    expect(within(screen.getByTestId('journey-header')).getByText('−00:35')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Até cinco minutos para a jornada de seis horas'),
    ).toHaveTextContent('🤯');
  } finally {
    jest.useRealTimers();
  }
});

test('mostra o easter egg após cinco toques e restaura o cabeçalho ao tocar ou após dez segundos', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 17, 0, 10) });
  try {
    await render(<JourneyScreen />);
    const header = screen.getByTestId('journey-header');
    const message = 'Leia muitos livros e beba bastante água';
    for (let tap = 0; tap < 4; tap += 1) await fireEvent.press(header);
    expect(screen.queryByText(message)).toBeNull();

    await fireEvent.press(header);
    expect(within(header).getByText(message)).toBeOnTheScreen();
    expect(screen.getByLabelText('Robô')).toHaveTextContent('🤖');
    await act(() => {
      jest.advanceTimersByTime(9_999);
    });
    expect(screen.getByText(message)).toBeOnTheScreen();
    await act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByText(message)).toBeNull();
    expect(screen.getByLabelText('Sem marcações')).toHaveTextContent('🤷');

    for (let tap = 0; tap < 5; tap += 1) await fireEvent.press(header);
    expect(screen.getByText(message)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar mensagem' }));
    expect(screen.queryByText(message)).toBeNull();
    expect(within(header).getByText('Situação Agora - 17:00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sem marcações')).toHaveTextContent('🤷');
  } finally {
    jest.useRealTimers();
  }
});

test('mostra o fantasma por um segundo após onze toques no cartão do emoji', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 17) });
  try {
    await render(<JourneyScreen />);
    const card = screen.getByTestId('journey-emoji-card');
    for (let tap = 0; tap < 10; tap += 1) await fireEvent.press(card);
    expect(screen.getByLabelText('Sem marcações')).toHaveTextContent('🤷');

    await fireEvent.press(card);
    expect(screen.getByLabelText('Fantasma')).toHaveTextContent('👻');
    expect(screen.getByText('Situação Agora - 17:00')).toBeOnTheScreen();
    await act(() => {
      jest.advanceTimersByTime(999);
    });
    expect(screen.getByLabelText('Fantasma')).toBeOnTheScreen();
    await act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByLabelText('Sem marcações')).toHaveTextContent('🤷');
  } finally {
    jest.useRealTimers();
  }
});

test('mostra a pergunta sobre hora extra apenas após o fim flexível com a jornada aberta', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 22) });
  try {
    saveDayMarks('2026-12-02', { marks: [660, 780, 840], official: null, source: 'manual' });
    saveScheduleSettings({ active: schedules[3], custom: null });
    await render(<JourneyScreen />);
    await act(() => {
      jest.advanceTimersByTime(0);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Simular login exigido' }));
    const overtime = 'Está fazendo hora extra?';
    expect(screen.getByText('Jornada em andamento')).toBeOnTheScreen();
    expect(screen.queryByText(overtime)).toBeNull();

    await act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(screen.getByText(overtime)).toBeOnTheScreen();
    expect(screen.queryByText('Jornada em andamento')).toBeNull();

    await fireEvent.changeText(
      screen.getByLabelText('Marcações de hoje'),
      '11:00 13:00 14:00 22:00',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByText('Jornada encerrada')).toBeOnTheScreen();
    expect(screen.queryByText(overtime)).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

test('lê ao abrir, preserva edição local no mesmo dia e só a substitui em releitura bem-sucedida', async () => {
  const day = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    const first = await render(<JourneyScreen />);
    expect(screen.getByText('PowerCatraca')).toBeOnTheScreen();
    expect(screen.getByText(/^Situação Agora/)).toBeOnTheScreen();
    expect(screen.getByText('Aguardando marcações')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sem marcações')).toHaveTextContent('🤷');
    expect(screen.queryByPlaceholderText('09:00 12:00 13:00')).toBeNull();
    expect(screen.queryByText('Um novo dia')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Acessar CEDSERJ' })).toBeNull();
    await fireEvent.press(await screen.findByRole('button', { name: 'Simular resposta' }));
    expect(screen.queryByText(day)).toBeNull();
    const field = screen.getByLabelText('Marcações de hoje');
    expect(field).toHaveStyle({ color: '#172922' });
    expect(screen.getByTestId('marks-input-frame')).toHaveStyle({
      backgroundColor: '#FFFFFF',
      justifyContent: 'center',
      minHeight: 48,
    });
    await fireEvent.changeText(screen.getByLabelText('Marcações de hoje'), '10:00 11:00');
    expect(field).toHaveStyle({ color: '#172922' });
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(field).toHaveStyle({ color: '#A50101' });
    await fireEvent.changeText(field, '09:00 12:00:15 13:00');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(field).toHaveStyle({ color: '#172922' });
    await fireEvent.changeText(field, '09:00 (12:00 13:00)');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(field).toHaveStyle({ color: '#A50101' });
    await first.unmount();
    await render(<JourneyScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Simular resposta' }));
    expect(screen.getByText(/As marcações de hoje foram editadas manualmente/)).toBeOnTheScreen();
    expect(screen.getByDisplayValue('09:00 (12:00 13:00)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
    expect(screen.getByText(day)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Simular falha' }));
    expect(screen.getByText('Erro ao obter as marcações')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('09:00 (12:00 13:00)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Acessar CEDSERJ' }));
    expect(openURL).toHaveBeenCalledWith(`https://app.cedserj.com.br/Marcacoes?datadodia=${day}`);
    await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Simular sequência ambígua' }));
    expect(screen.getByText('Nenhuma marcação carregada')).toBeOnTheScreen();
    expect(screen.getByText('12:26 · 13:57')).toHaveStyle({ fontWeight: '700' });
    expect(screen.queryByText('Erro ao obter as marcações')).toBeNull();
    expect(screen.getByDisplayValue('09:00 (12:00 13:00)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Acessar CEDSERJ' }));
    expect(openURL).toHaveBeenLastCalledWith(
      `https://app.cedserj.com.br/Marcacoes?datadodia=${day}`,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Simular resposta' }));
    expect(screen.getByText('Marcações de ponto relidas do site do CEDSERJ')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('09:00 12:00 13:00')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Acessar CEDSERJ' })).toBeNull();
    expect(screen.queryByText(/As marcações de hoje foram editadas manualmente/)).toBeNull();
    expect(screen.getByLabelText('Marcações de hoje')).toHaveStyle({ color: '#172922' });
    await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Simular dia vazio' }));
    expect(screen.getByText('Sem marcações')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Jornada preferida' })).toBeNull();
  } finally {
    openURL.mockRestore();
  }
});

test('mostra o aviso de leitura incompleta até o usuário aplicar marcações manuais', async () => {
  await render(<JourneyScreen />);
  await fireEvent.press(await screen.findByText('Simular sequência ambígua'));

  const input = screen.getByLabelText('Marcações de hoje');
  expect(input).toHaveProp('value', '');
  expect(screen.getByLabelText('Marcações incorretas')).toHaveTextContent('😵‍💫');
  expect(screen.getByText('Nenhuma marcação carregada')).toHaveStyle({
    color: '#9B2929',
    fontWeight: '700',
  });
  expect(screen.getByText(/As marcações lidas parecem estar incompletas:/)).toHaveStyle({
    color: '#9B2929',
  });
  expect(screen.getByText('12:26 · 13:57')).toHaveStyle({ fontWeight: '700' });
  expect(
    screen.getByText(/Clique no botão abaixo e verifique no site do CEDSERJ/),
  ).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Acessar CEDSERJ' })).toBeOnTheScreen();
  expect(screen.getByText('Sem marcações')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Jornada preferida' })).toBeNull();

  const apply = screen.getByRole('button', { name: 'Aplicar' });
  await fireEvent.changeText(input, '12:26 13:15 13:57');
  await fireEvent.press(apply);
  expect(screen.queryByText('Nenhuma marcação carregada')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Acessar CEDSERJ' })).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
  await fireEvent.press(screen.getByText('Simular sequência ambígua'));
  expect(screen.getByText('Nenhuma marcação carregada')).toBeOnTheScreen();
  expect(input).toHaveProp('value', '12:26 13:15 13:57');

  await fireEvent.changeText(input, '12:26 13:99');
  expect(screen.queryByText('Marcações inválidas')).toBeNull();
  await fireEvent.press(apply);
  expect(screen.getByText('Marcações inválidas')).toHaveStyle({ color: '#9B2929' });
  expect(screen.getByLabelText('Marcações incorretas')).toHaveTextContent('😵‍💫');
  expect(screen.queryByText('Nenhuma marcação carregada')).toBeNull();
  expect(screen.getByRole('togglebutton', { name: 'Saída às 13:15' })).toBeOnTheScreen();
  expect(input).toHaveProp('value', '12:26 13:99');

  await fireEvent.changeText(input, '12:26 13:20 13:57');
  await fireEvent.press(apply);
  expect(screen.queryByText('Marcações inválidas')).toBeNull();
  expect(screen.queryByLabelText('Marcações incorretas')).toBeNull();
  expect(screen.getByRole('togglebutton', { name: 'Saída às 13:20' })).toBeOnTheScreen();
});

test('a releitura vazia avisa em vermelho e preserva as marcações manuais', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    await render(<JourneyScreen />);
    await fireEvent.press(await screen.findByText('Simular resposta'));
    const field = screen.getByLabelText('Marcações de hoje');
    await fireEvent.changeText(field, '10:05 12:00 13:00');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
    await fireEvent.press(screen.getByText('Simular dia vazio'));

    expect(screen.getByDisplayValue('10:05 12:00 13:00')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Nenhuma marcação encontrada no site do condomínio. Clique no botão abaixo para verificar.',
      ),
    ).toHaveStyle({ color: '#9B2929' });
    expect(screen.queryByText(/Os valores manuais serão substituídos/)).toBeNull();
    const access = screen.getByRole('button', { name: 'Acessar CEDSERJ' });
    await fireEvent.press(access);
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining('/Marcacoes?datadodia='));

    await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
    await fireEvent.press(screen.getByText('Simular resposta'));
    expect(screen.getByDisplayValue('09:00 12:00 13:00')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Acessar CEDSERJ' })).toBeNull();
  } finally {
    openURL.mockRestore();
  }
});

test('valida apenas ao salvar e restaura a tabela no dia seguinte sem as batidas anteriores', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 1, 18) });
  try {
    const first = await render(<JourneyScreen />);
    await act(() => {
      jest.advanceTimersByTime(0);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Simular resposta' }));
    const start = screen.getByLabelText('Início flexível');
    const end = screen.getByLabelText('Fim flexível');
    await fireEvent.changeText(start, '');
    await fireEvent.changeText(end, '20:6');
    expect(screen.queryByText('Preenchimento obrigatório')).toBeNull();
    expect(screen.queryByText('Valor incorreto')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar tabela personalizada' }));
    expect(
      within(screen.getByTestId('schedule-field-flexStart')).getByText('Preenchimento obrigatório'),
    ).toHaveStyle({
      color: '#A50101',
      fontSize: 14,
      fontWeight: '700',
    });
    expect(
      within(screen.getByTestId('schedule-field-flexEnd')).getByText('Valor incorreto'),
    ).toBeOnTheScreen();
    await fireEvent.changeText(start, '8:58');
    await fireEvent(start, 'blur');
    expect(screen.getByDisplayValue('08:58')).toBeOnTheScreen();
    await fireEvent.changeText(end, '20:00');
    await fireEvent.changeText(screen.getByLabelText('Início almoço'), '');
    await fireEvent.changeText(screen.getByLabelText('Fim almoço'), '');
    await fireEvent.changeText(screen.getByLabelText('Crédito máximo'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar tabela personalizada' }));
    expect(screen.queryByText('Valor incorreto')).toBeNull();
    expect(screen.queryByText(/Tabela em uso/)).toBeNull();
    await first.unmount();

    jest.setSystemTime(new Date(2026, 11, 2, 18));
    await render(<JourneyScreen />);
    await act(() => {
      jest.advanceTimersByTime(0);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Simular falha' }));
    expect(screen.getByDisplayValue('08:58')).toBeOnTheScreen();
    expect(screen.queryByDisplayValue('09:00 12:00 13:00')).toBeNull();
    expect(screen.getByText('Sem marcações')).toBeOnTheScreen();
  } finally {
    jest.useRealTimers();
  }
});

test('aplica a jornada, evita projetar fora da faixa e atualiza o saldo no horário solicitado', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 1, 18, 0, 35) });
  try {
    await render(<JourneyScreen />);
    await act(() => {
      jest.advanceTimersByTime(0);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Simular falha' }));
    const editor = screen.getByLabelText('Marcações de hoje');
    await fireEvent.changeText(editor, '12:04\n13:16 13:46');
    expect(screen.getByDisplayValue('12:04 13:16 13:46')).toBeOnTheScreen();
    await fireEvent(editor, 'submitEditing');
    expect(screen.getByText('PowerCatraca')).toBeOnTheScreen();
    expect(screen.getByText('Situação Agora - 18:00')).toBeOnTheScreen();
    expect(screen.queryByText('Marcações aplicadas.')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Atualizar$/ })).toBeNull();
    expect(screen.getByText('Jornada em andamento')).toBeOnTheScreen();
    expect(screen.queryByText('Ao longo do dia')).toBeNull();
    expect(screen.getByText('Agora')).toBeOnTheScreen();
    expect(screen.getByText('Início do zero')).toBeOnTheScreen();
    expect(screen.getByText('Fim da faixa')).toBeOnTheScreen();
    expect(screen.queryByText(/Tabela em uso/)).toBeNull();
    expect(screen.getByText('Sem projeção na faixa')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Início flexível'), '11:00');
    await fireEvent.changeText(screen.getByLabelText('Fim flexível'), '22:00');
    await fireEvent.changeText(screen.getByLabelText('Início almoço'), '13:00');
    await fireEvent.changeText(screen.getByLabelText('Fim almoço'), '18:00');
    expect(screen.queryByRole('button', { name: 'Salvar tabela personalizada' })).toBeNull();
    expect(screen.queryByText(/Tabela em uso/)).toBeNull();
    expect(screen.getByText('20:04')).toBeOnTheScreen();
    expect(screen.getAllByText('+01:56')).toHaveLength(2);

    await act(() => {
      jest.advanceTimersByTime(24_999);
    });
    expect(screen.getByText('Situação Agora - 18:00')).toBeOnTheScreen();
    await act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByText('Situação Agora - 18:01')).toBeOnTheScreen();
    await act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(screen.getByText('Situação Agora - 18:02')).toBeOnTheScreen();

    jest.setSystemTime(new Date(2026, 11, 1, 18, 30));
    await fireEvent.press(screen.getByTestId('journey-header'));
    expect(screen.getByText('Situação Agora - 18:30')).toBeOnTheScreen();

    const exit = screen.getByRole('togglebutton', { name: 'Saída às 13:16' });
    expect(within(exit).getByText('(Saída)')).toBeOnTheScreen();
    expect(screen.queryByText('F1')).toBeNull();
    await fireEvent.press(within(exit).getByText('13:16'));
    const serviceExit = screen.getByRole('togglebutton', { name: 'Saída a Serviço às 13:16' });
    expect(within(serviceExit).getByText('(Saída a Serviço)')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('12:04 (13:16 13:46)')).toBeOnTheScreen();
    await fireEvent.press(serviceExit);
    expect(screen.getByDisplayValue('12:04 13:16 13:46')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Marcações de hoje'), '12:04 13:16');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByText('Situação Agora - 18:30')).toBeOnTheScreen();
    expect(screen.getByText('Jornada encerrada')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Limpar marcações' })).toBeNull();
    await fireEvent.changeText(editor, '');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByText('Aguardando marcações')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhuma marcação carregada')).toBeNull();
    expect(screen.getByText('Situação')).toBeOnTheScreen();
    expect(screen.getByText('Sem marcações')).toBeOnTheScreen();
  } finally {
    jest.useRealTimers();
  }
});

test('exibe os detalhes de privacidade somente quando a seção está expandida', async () => {
  await render(<JourneyScreen />);
  const title = /Privacidade e Segurança\s+Toque aqui para saber mais/;
  const portal = 'https://app.cedserj.com.br/Marcacoes';
  expect(screen.queryByText(portal)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: title, expanded: false }));
  expect(screen.getByRole('link', { name: portal })).toBeOnTheScreen();
  expect(
    screen.getByText(/aplicativo oficial deles\. A PowerCatraca lê a tabela/),
  ).toBeOnTheScreen();
  expect(screen.queryByText(/A tela do portal pode passar pelas páginas de login/)).toBeNull();
  expect(
    screen.getByText(/o sistema apaga os dados guardados no armazenamento privado do app\./),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: title, expanded: true }));
  expect(screen.queryByText(portal)).toBeNull();
});

test('oferece login sem abrir o portal, permite cancelar e preserva edições após autenticar', async () => {
  await render(<JourneyScreen />);
  await fireEvent.press(await screen.findByText('Simular login exigido'));
  expect(screen.getByText('Usuário não autenticado')).toBeOnTheScreen();
  expect(screen.queryByText('Formulário oficial')).toBeNull();
  expect(screen.queryByText('Acessar CEDSERJ')).toBeNull();
  const field = screen.getByLabelText('Marcações de hoje');
  await fireEvent.changeText(field, '10:00 11:00');
  await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));

  await fireEvent.press(screen.getByRole('button', { name: 'Autenticar no CEDSERJ' }));
  expect(screen.getByText('Formulário oficial')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Fechar formulário'));
  expect(screen.getByText('Usuário não autenticado')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Autenticar no CEDSERJ' }));
  await fireEvent.press(screen.getByText('Simular resposta'));
  expect(screen.queryByText('Formulário oficial')).toBeNull();
  expect(screen.queryByText('Usuário não autenticado')).toBeNull();
  expect(screen.getByDisplayValue('10:00 11:00')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
  await fireEvent.press(screen.getByText('Simular login exigido'));
  expect(screen.getByText('Usuário não autenticado')).toBeOnTheScreen();
  expect(screen.queryByText('Erro ao obter as marcações')).toBeNull();
});

test('oferece autenticação mesmo quando a consulta inicial falha sem confirmar a sessão', async () => {
  await render(<JourneyScreen />);
  await fireEvent.press(await screen.findByText('Simular falha'));
  expect(screen.queryByText('Usuário não autenticado')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Autenticar no CEDSERJ' }));
  expect(screen.getByText('Formulário oficial')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Fechar formulário'));
  expect(screen.getByRole('button', { name: 'Autenticar no CEDSERJ' })).toBeOnTheScreen();
});

test('mostra a dica só em foco e usa o início do zero enquanto não há horário preferido', async () => {
  const first = await render(<JourneyScreen />);
  await fireEvent.press(await screen.findByText('Simular falha'));
  expect(screen.queryByText('Erro ao obter as marcações')).toBeNull();
  const input = screen.getByLabelText('Marcações de hoje');
  const hint = 'Use parênteses para a Saída a Serviço';
  expect(screen.queryByText(hint, { includeHiddenElements: true })).toBeNull();
  await fireEvent(input, 'focus');
  expect(screen.getByText(hint)).toBeOnTheScreen();
  await fireEvent(input, 'blur');
  expect(screen.queryByText(hint, { includeHiddenElements: true })).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Reler' }));
  await fireEvent.press(screen.getByText('Simular resposta'));
  expect(within(screen.getByTestId('preferred-exit-card')).getByText('16:45')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Jornada preferida' }));
  expect(screen.queryByText('09:00–20:00')).toBeNull();
  const ok = screen.getByRole('button', { name: 'OK' });
  const clear = screen.getByRole('button', { name: 'Limpar' });
  expect(screen.getAllByRole('button', { name: /^(OK|Limpar)$/ })).toEqual([ok, clear]);
  expect(clear).toHaveStyle({ backgroundColor: '#A50101' });
  const picker = screen.getByTestId('preferred-exit-time');
  expect(picker).toHaveProp('display', 'spinner');
  expect(picker).toHaveProp('value', new Date('2000-01-01T16:45:00Z'));
  expect(picker).toHaveProp('minimumDate', new Date('2000-01-01T09:00:00Z'));
  expect(picker).toHaveProp('maximumDate', new Date('2000-01-01T20:00:00Z'));
  await fireEvent(picker, 'valueChange', {}, new Date('2000-01-01T17:00:00Z'));
  await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
  expect(within(screen.getByTestId('preferred-exit-card')).getByText('17:00')).toBeOnTheScreen();
  await first.unmount();

  await render(<JourneyScreen />);
  await fireEvent.press(await screen.findByText('Simular resposta'));
  const card = screen.getByTestId('preferred-exit-card');
  expect(within(card).getByText('17:00')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Jornada'), '08:00');
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar tabela personalizada' }));
  expect(within(card).getByText('17:00')).toBeOnTheScreen();
  expect(within(card).getByText('−00:45')).toHaveStyle({ color: '#A50101', fontWeight: '800' });
  await fireEvent.press(card);
  await fireEvent.press(screen.getByRole('button', { name: 'Limpar' }));
  expect(within(card).getByText('17:45')).toBeOnTheScreen();
  expect(within(card).getByText('00:00')).toHaveStyle({ color: '#1E428B', fontWeight: '800' });
});
