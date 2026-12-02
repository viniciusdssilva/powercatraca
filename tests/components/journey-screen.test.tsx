import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { Linking } from 'react-native';

import JourneyScreen from '@/components/journey-screen';
import type { PortalViewProps } from '@/portal/portal-view.types';
import { removeLocal } from '@/storage/local-storage';

jest.mock('@/storage/local-storage', () => {
  const storage = new Map<string, string>();
  return {
    readLocal: (key: string) => storage.get(key) ?? null,
    writeLocal: (key: string, value: string) => storage.set(key, value),
    removeLocal: (key: string) => storage.delete(key),
  };
});

beforeEach(() => {
  removeLocal('daily-marks');
  removeLocal('schedule');
});

jest.mock('@expo/ui', () => {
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
    Picker: Object.assign(() => null, { Item: () => null }),
    Slider: () => null,
  };
});

jest.mock('@/portal/portal-view', () => {
  const { Pressable, Text, View } =
    jest.requireActual<typeof import('react-native')>('react-native');
  const { PortalSequenceError } =
    jest.requireActual<typeof import('@/portal/cedserj')>('@/portal/cedserj');
  return {
    PortalView: ({ requestId, day, onMarks, onFailure }: PortalViewProps) => (
      <View>
        <Text>{day}</Text>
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
            onFailure(requestId, new PortalSequenceError('09:00:00 Entrada · 09:15:00 Entrada'));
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
    expect(screen.getByText(/^Saldo Agora/)).toBeOnTheScreen();
    expect(screen.getByText('Aguardando marcações')).toBeOnTheScreen();
    expect(screen.queryByPlaceholderText('09:00 12:00 13:00')).toBeNull();
    expect(screen.queryByText('Um novo dia')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Acessar CEDSERJ' })).toBeNull();
    await fireEvent.press(await screen.findByRole('button', { name: 'Simular resposta' }));
    expect(screen.queryByText(day)).toBeNull();
    const field = screen.getByLabelText('Marcações de hoje');
    expect(field).toHaveStyle({ backgroundColor: '#FFFFFF', color: '#172922' });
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
    await fireEvent.press(screen.getByRole('button', { name: 'Reler marcações' }));
    expect(screen.getByText(day)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Simular falha' }));
    expect(screen.getByText('Erro ao obter as marcações')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('09:00 (12:00 13:00)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Acessar CEDSERJ' }));
    expect(openURL).toHaveBeenCalledWith(`https://app.cedserj.com.br/Marcacoes?datadodia=${day}`);
    await fireEvent.press(screen.getByRole('button', { name: 'Reler marcações' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Simular sequência ambígua' }));
    expect(screen.getByText(/09:00:00 Entrada · 09:15:00 Entrada/)).toBeOnTheScreen();
    expect(screen.queryByText('Erro ao obter as marcações')).toBeNull();
    expect(screen.getByDisplayValue('09:00 (12:00 13:00)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Reler marcações' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Simular resposta' }));
    expect(screen.getByText('Marcações de ponto relidas do site do CEDSERJ')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('09:00 12:00 13:00')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Acessar CEDSERJ' })).toBeNull();
    expect(screen.queryByText(/As marcações de hoje foram editadas manualmente/)).toBeNull();
    expect(screen.getByLabelText('Marcações de hoje')).toHaveStyle({ color: '#172922' });
    await fireEvent.press(screen.getByRole('button', { name: 'Reler marcações' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Simular dia vazio' }));
    expect(screen.getByText('Sem marcações')).toBeOnTheScreen();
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
    expect(screen.getByText(/Tabela em uso · Personalizada/)).toBeOnTheScreen();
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
    expect(screen.getByText('Saldo Agora · 18:00')).toBeOnTheScreen();
    expect(screen.queryByText('Marcações aplicadas.')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Atualizar$/ })).toBeNull();
    expect(screen.getByText('Jornada em andamento')).toBeOnTheScreen();
    expect(screen.queryByText('Ao longo do dia')).toBeNull();
    expect(screen.getByText('Agora')).toBeOnTheScreen();
    expect(screen.getByText('Início do zero')).toBeOnTheScreen();
    expect(screen.getByText('Fim da faixa')).toBeOnTheScreen();
    expect(screen.getByText('Tabela em uso · 0107 · 09:00–20:00')).toBeOnTheScreen();
    expect(screen.getByText('Sem projeção na faixa')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Início flexível'), '11:00');
    await fireEvent.changeText(screen.getByLabelText('Fim flexível'), '22:00');
    await fireEvent.changeText(screen.getByLabelText('Início almoço'), '13:00');
    await fireEvent.changeText(screen.getByLabelText('Fim almoço'), '18:00');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar tabela personalizada' }));
    expect(screen.getByText('Tabela em uso · 0127 · 11:00–22:00')).toBeOnTheScreen();
    expect(screen.getByText('20:04')).toBeOnTheScreen();
    expect(screen.getAllByText('+01:56')).toHaveLength(2);

    await act(() => {
      jest.advanceTimersByTime(29000);
    });
    expect(screen.getByText('Saldo Agora · 18:00')).toBeOnTheScreen();
    await act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText('Saldo Agora · 18:01')).toBeOnTheScreen();

    jest.setSystemTime(new Date(2026, 11, 1, 18, 30));
    await fireEvent.press(screen.getByTestId('journey-header'));
    expect(screen.getByText('Saldo Agora · 18:30')).toBeOnTheScreen();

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
    expect(screen.getByText('Saldo Agora · 18:30')).toBeOnTheScreen();
    expect(screen.getByText('Jornada encerrada')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Limpar marcações' })).toBeNull();
    await fireEvent.changeText(editor, '');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByText('Aguardando marcações')).toBeOnTheScreen();
    expect(screen.getByText('Nenhuma marcação carregada')).toBeOnTheScreen();
    expect(screen.getByText('Situação')).toBeOnTheScreen();
    expect(screen.getByText('Sem marcações')).toBeOnTheScreen();
  } finally {
    jest.useRealTimers();
  }
});

test('exibe os detalhes de privacidade somente quando a seção está expandida', async () => {
  await render(<JourneyScreen />);
  const title = 'Privacidade e Segurança - toque aqui para saber mais';
  const portal = 'https://app.cedserj.com.br/Marcacoes';
  expect(screen.queryByText(portal)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: title, expanded: false }));
  expect(screen.getByRole('link', { name: portal })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: title, expanded: true }));
  expect(screen.queryByText(portal)).toBeNull();
});
