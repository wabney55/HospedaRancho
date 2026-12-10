import { Document, Packer, Paragraph, TextRun, AlignmentType } from "docx";
import PDFDocument from "pdfkit";
import type { Booking } from "@prisma/client";
import { dateLabel } from "@/lib/dates";
import { money, percentage } from "@/lib/format";
import type { LandlordConfiguration } from "@/lib/contract-settings";

function contractDate(date: Date) {
  const value = dateLabel(date);
  return value.replace(/^(\d{2}) de ([a-zç]+) de (\d{4})$/i, (_, day, month, year) => {
    return day + " de " + month.charAt(0).toUpperCase() + month.slice(1) + " de " + year;
  });
}

function addressOf(booking: Booking) {
  const line = [booking.clientAddress, booking.clientNumber].filter(Boolean).join(", ");
  return [
    line,
    booking.clientNeighborhood,
    [booking.clientCity, booking.clientState].filter(Boolean).join("-"),
  ]
    .filter(Boolean)
    .join(", ");
}

export function contractLines(booking: Booking, landlord: LandlordConfiguration, generatedAt = new Date()) {
  const start = dateLabel(booking.startDate) + " às " + booking.checkInTime;
  const end = dateLabel(booking.endDate) + " às " + booking.checkOutTime;
  const locatarioAddress = addressOf(booking) || "__________________________________________________";
  const signalPercentage = Number(booking.totalValue) > 0 ? (Number(booking.signalValue) / Number(booking.totalValue)) * 100 : 0;
  const remainingValue = Math.max(0, Number(booking.totalValue) - Number(booking.signalValue));
  const paymentClause =
    booking.paymentType === "FULL_100"
      ? "Fica ajustado que 100% do valor total, correspondente a " + money(booking.totalValue) + ", foi pago no dia " +
        (booking.fullPaymentDate ? dateLabel(booking.fullPaymentDate) : "________________") +
        "."
      : "Fica ajustado que o LOCATÁRIO pagará como sinal o valor de " + money(Number(booking.signalValue)) + " (" + percentage(signalPercentage) + " do valor total), até " +
        (booking.signalPaymentDate ? dateLabel(booking.signalPaymentDate) : "________________") +
        ". O saldo restante, no valor de " + money(remainingValue) + ", deverá ser pago até " +
        (booking.remainingPaymentDate ? dateLabel(booking.remainingPaymentDate) : "________________") +
        ".";

  return [
    "CONTRATO DE LOCAÇÃO DE IMÓVEL RANCHO VERANEIO POUZADA (RANCHO GRUGEL)",
    "",
    "LOCADOR: " + landlord.name + ", nacionalidade " + landlord.nationality + ", estado civil " + landlord.maritalStatus + ", RG nº " + landlord.rg + ", CPF nº " + landlord.cpf + ", residente no endereço " + landlord.address + ".",
    "LOCATÁRIO: " +
      booking.clientName +
      ", portador(a) da cédula de identidade R.G. nº " +
      (booking.clientRG || "________________") +
      " e CPF/CNPJ nº " +
      (booking.clientCPF || "________________") +
      ", residente e domiciliado(a) na " +
      locatarioAddress +
      ".",
    "OUTRAS INFORMAÇOES:",
    "",
    "CLÁUSULA PRIMEIRA - DO OBJETO DA LOCAÇÃO",
    "1.1 O objeto deste contrato de locação é o imóvel, situado as margens esquerda do Rio Jaurú-MT, cerca de 1 KM da Cidade de Indiavaí-MT.",
    "1.2 O imóvel tem a capacidade para hospedagem de no máximo de 12 (doze) acomodados no imóvel, ainda que o imóvel tenha espaço para acomodar mais pessoas.",
    "",
    "CLÁUSULA SEGUNDA - DO MOBILIÁRIO QUE COMPÕE O IMÓVEL",
    "2.1 O imóvel é guarnecido pelos seguintes móveis e utensílios, todos em bom estado de conservação e funcionamento:",
    "SALA: 1 (uma) TV de 70 (setenta) polegadas; 1 (um) sofá na cor marrom; 1 (um) aparelho internet wi fi; 1 (um) ar condicionado 24 bts Elgin.",
    "QUARTOS: 1 (uma) Suíte; 2 (dois) Quartos, ambos contem aparelhos de ar Condicionado TCL 12 (doze): Camas de casal com beliche de madeira, colchões, travesseiros,enxovais e armários.",
    "COZINHA: 1 (uma) Geladeira Panasonic Inverter; 1 (um) Bebedouro ibbl; talheres; Copos.",
    "1 panela elétrica Electrolux 5 LT,",
    "1 liquidificador Walita",
    "BANHEIROS: 3 (três) Banheiros, todos com instalações básicas como Pia, Privadas em perfeito funcionamento, Balcão de Pia suspenso, todos na cor branco, ralo, saboneteira, chuveiro no vaso sanitário,registro de chuveiro e torneira de plástico sem rachaduras ou rebocos.",
    "VARANDA: 1 (um) freezer Eletrolux 2 tampas; 1 (uma) Mesa de madeira medindo aproximadamente 5 (cinco) metros com 5(cinco) bancos também de madeira e1(uma) Churrasqueira contendo Grelhas.",
    "PISCINA: 1 (uma) Piscina medindo 5x3 de largura, 1.50 (um metro e meio) de profundidade",
    "ACABAMENTOS: Na extensão de toda a sala, cozinha, banheiros e varanda existem piso de porcelanato, em ótimo estado de conservação.",
    "ELÉTRICA: Toda rede elétrica, incluindo tomadas, lâmpadas e saídas de energia para chuveiros e ar condicionado encontram-se completamente instalados, em bom estado de conservação e funcionamento.",
    "TRINCOS e FECHADURAS: Em bom estado de conservação. Tais acessórios estão em perfeito funcionamento, sem arranhões, defeitos ou dificuldade no seu manuseio.",
    "PISOS E AZULEJOS: Todos os pisos e azulejos estão em bom estado de conservação, sem nenhum azulejo quebrado, trincado ou arranhado.",
    "VIDRAÇAS e JANELAS: Todas as janelas, blindex e vidros estão em perfeitas condições, não apresentam nenhum defeito, trincado, arranhões ou dificuldades no manuseio.",
    "Quiosque Beira Rio, 1 cervejeira Metal frio, 1 mesa de sinuca em.perfeito estado, 4 tacos, 1 fogão Cooktop de duas bocas, churrasqueira com uma.grelha, 8 lâmpadas com.decoracao artesanal, 20 Acentos tamboretes.",
    "CHAVES: No ato do check-in serão entregues as chaves destinadas à abertura da porta principal e demais dependências. Qualquer impugnação à presente relação deverá ser comunicada ao LOCADOR por escrito, dentro de 48 horas a contar do horário de check-in, pelo telefone " + landlord.phone + ". A falta de comunicação implica em aceitação de vistoria realizada nos termos descritos acima.",
    "",
    "CLÁUSULA TERCEIRA - DO PRAZO DE VIGÊNCIA",
    "3.1 O prazo da locação é de " +
      booking.totalDays +
      " dias, iniciando-se em " +
      start +
      ", com término em " +
      end +
      ", independentemente de aviso, notificação ou interpelação judicial ou extrajudicial.",
    "3.2 A permanência no imóvel após o prazo contratado implicará no pagamento da diária em dobro, calculado por hora proporcional que exceder até a definitiva desocupação, bem como perdas e danos em razão de eventual atraso na entrega do imóvel para o próximo inquilino.",
    "",
    "CLÁUSULA QUARTA - DA FORMA DE PAGAMENTO",
    "4.1 O valor do aluguel para o período acima fica ajustado no Total de " +
      money(booking.totalValue) +
      " referente a " +
      booking.totalDays +
      " diárias, no valor individual de " +
      money(booking.dailyValue) +
      " cada uma.",
    "4.2 " + paymentClause,
    "",
    "CLÁUSULA QUINTA - DAS DESPESAS, TAXAS E TRIBUTOS",
    "5.1 O valor da locação inclui todas as taxas, tributos e despesas inerentes ao imóvel, tais como, luz, gás, sinal de internet, TV a cabo, bem como outras não discriminadas, mas que recaem sobre imóvel.",
    "5.2 O lixo produzido pelos hospedes durante a hospedagem deverão ser colocados no lugar destinado para tal, onde a coleta e efetuada pela Prefeitura (localizado na delimitação do asfalto para estrada de terra no sentido Ranchos), a responsabilidade de quem hospeda.",
    "",
    "CLÁUSULA SEXTA - DA DESISTÊNCIA",
    "6.1 Em caso de desistência da locação por parte do LOCATÁRIO, comunicada até " +
      (booking.cancellationDeadline ? dateLabel(booking.cancellationDeadline) : "________________") +
      ", o inquilino perderá 100% (cem por cento) do SINAL depositado, correspondente a " + money(Number(booking.signalValue)) + ".",
    "6.2 Em caso de desistência da locação por parte do LOCADOR, sem justo motivo, será devido ao LOCATÁRIO a pena de multa no valor de 20% (vinte por cento) do valor do SINAL.",
    "",
    "CLÁUSULA SÉTIMA - DA CONSERVAÇÃO",
    "7.1. Ao LOCATÁRIO recai a responsabilidade por zelar pela conservação, limpeza do imóvel, segurança, prezando pelos cuidados necessários, inclusive danos pessoais que por ventura venham ocorrer nas dependências do imóvel, devendo notificar o LOCADOR sobre qualquer avaria.",
    "7.2 O LOCATÁRIO está obrigado a devolver o imóvel nas mesmas condições de conservação de quando entregue. Entregar a casa organizada e limpa.",
    "7.3 O LOCATÁRIO é responsável por qualquer sinistro causado ao imóvel ou ao mobiliário que o guarnece, exceto aqueles ocasionados por desgaste natural do tempo.",
    "7.4 O Locatário deve manter o som até às 23:00, passando desse horário, somente som ambiente, pra não ter problemas com vizinhos.",
    "PARÁGRAFO ÚNICO: O LOCATÁRIO declara receber o imóvel em perfeito estado de conservação e perfeito funcionamento.",
    "",
    "CLÁUSULA OITAVA - DA DESTINAÇÃO DO IMÓVEL",
    "8.1 O LOCATÁRIO declara que o imóvel ora locado, destina-se única e exclusivamente para lazer de modo geral.",
    "8.2 O LOCATÁRIO obriga por si e demais dependentes e convidados, a respeitar os direitos de vizinhança com rigorosa observância da Convenção, Regulamento Interno ou outros regulamentos porventura existentes (anexado ao presente contrato).",
    "",
    "CLÁUSULA NONA - DOS ANIMAIS DOMÉSTICOS",
    "10.1 É permitida a manutenção de animais de pequeno e médio porte no interior do imóvel, desde que observadas as regras do “Rancho Grugel, tais como:",
    "I. Os sons emitidos por qualquer animal doméstico deve obedecer o horário de silêncio e não perturbar o sossego dos demais vizinhos;",
    "II. Nos animais de médio porte ou notoriamente agressivos devem utilizar focinheira;",
    "III. Fica a cargo dos hospedes o recolhimento ou limpeza de qualquer dejeto do animal",
    "VIX. Os dejetos dos animais recolhidos na rua durante devem ser deixados na lixeira da entrada do Rancho evitando qualquer odor",
    "",
    "CLAUSULA DÉCIMA: DO MOTOR DA PISCINA",
    "10.1 O Motor da piscina tem que obedecer um período de 6 (seis) horas ligado, após tem que ser desligado por 40 (quarenta), após este tempo pode-se ligar novamente, tal procedimento é necessário para evitar danos ao respectivo motor.",
    "",
    "CLÁUSULA DÉCIMA PRIMEIRA - DO FORO",
    "11.1. As partes elegem o foro da Comarca de Araputanga-MT, para dirimirem qualquer litígio decorrente do presente termo.",
    "E, por assim estarem justos e contratados, extrai o presente instrumento em (02) duas vias, para um só efeito, assinando-as.",
    "",
    "Indiavaí, " + contractDate(generatedAt),
    "",
    "LOCADOR:",
    "_______________________________",
    "",
    "LOCATÁRIO (OS):",
    "_______________________________",
  ];
}

function isHeading(line: string) {
  return line.startsWith("CLÁUSULA ") || line.startsWith("CLAUSULA ");
}

export async function createContractDocx(booking: Booking, landlord: LandlordConfiguration, generatedAt = new Date()) {
  const lines = contractLines(booking, landlord, generatedAt);
  const paragraphs = lines.map((line, index) => {
    const title = index === 0;
    const heading = isHeading(line);
    return new Paragraph({
      alignment: title ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
      spacing: { after: title || heading ? 180 : 90, line: 280 },
      children: [
        new TextRun({
          text: line || " ",
          bold: title || heading,
          size: title ? 26 : heading ? 22 : 20,
          font: "Times New Roman",
        }),
      ],
    });
  });
  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 1100, right: 1100, bottom: 1100, left: 1100 } } },
        children: paragraphs,
      },
    ],
  });
  return Packer.toBuffer(doc);
}

export async function createContractPdf(booking: Booking, landlord: LandlordConfiguration, generatedAt = new Date()) {
  const lines = contractLines(booking, landlord, generatedAt);
  const doc = new PDFDocument({ size: "A4", margins: { top: 52, bottom: 52, left: 58, right: 58 } });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const heading = isHeading(line);
    doc
      .font(i === 0 || heading ? "Times-Bold" : "Times-Roman")
      .fontSize(i === 0 ? 13 : heading ? 11 : 9.5)
      .text(line || " ", { align: i === 0 ? "center" : "justify", lineGap: 2 });
    if (line === "") doc.moveDown(0.45);
    else doc.moveDown(0.14);
  }
  doc.end();
  return result;
}

