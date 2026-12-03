import { StyleSheet } from "@react-pdf/renderer";

export type FicheEvaluationTableBlock = {
  title: string;
  items?: string[];
};

export const FICHE_EVALUATION_BLOCKS: readonly FicheEvaluationTableBlock[] = [
  {
    title: "Le candidat est présent tout au long de la formation",
  },
  {
    title: "Protection adaptée",
    items: ["- Identifie le danger", "- Action de protection efficace"],
  },
  {
    title: "Secourir",
    items: [
      "- Identifie les signes",
      "- Gestes conformes aux recommandations PSC 1",
      "- CAT conforme aux recommandations PSC 1",
    ],
  },
  {
    title: "Alerter ou faire Alerter",
    items: [
      "- Transmet les informations",
      "- Répond aux questions posées par les services de secours",
      "- Applique les consignes données",
    ],
  },
  {
    title: "Surveillance",
    items: [
      "- Adaptée à l'état de la victime et jusqu'à l'arrivée des secours",
      "- Protéger de la chaleur, du froid ou des intempéries",
    ],
  },
  {
    title: "Prévention",
    items: [
      "- Identifie le danger",
      "- Propose une action de prévention adaptée",
    ],
  },
];

export const ficheEvaluationStyles = StyleSheet.create({
  titleBox: {
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#000000",
    marginBottom: 12,
  },
  titleTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: "#000000",
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 34,
  },
  logoSlot: {
    width: 82,
    height: 26,
    justifyContent: "center",
  },
  logoImg: {
    width: 82,
    height: 26,
    objectFit: "contain",
  },
  titleMain: {
    flex: 1,
    fontSize: 11,
    fontWeight: "bold",
    textAlign: "center",
    paddingHorizontal: 6,
  },
  refText: {
    width: 28,
    fontSize: 8,
    textAlign: "right",
  },
  subtitleRow: {
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  subtitleText: {
    fontSize: 13,
    fontWeight: "bold",
    textAlign: "center",
  },
  checkboxRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 48,
    marginBottom: 14,
  },
  checkboxItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  checkboxLabel: {
    fontSize: 10,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 12,
  },
  metaField: {
    flexDirection: "row",
    flex: 1,
    fontSize: 10,
  },
  lineField: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: "bold",
    marginRight: 4,
  },
  fieldValueLine: {
    flex: 1,
    borderBottomWidth: 0.7,
    borderBottomStyle: "solid",
    borderBottomColor: "#000000",
    paddingBottom: 2,
    paddingLeft: 4,
    minHeight: 13,
    fontSize: 10,
  },
  tableOuter: {
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#000000",
    marginTop: 4,
    marginBottom: 14,
  },
  tableHeaderRow: {
    flexDirection: "row",
    borderBottomWidth: 0.8,
    borderBottomStyle: "solid",
    borderBottomColor: "#000000",
  },
  criteriaCol: {
    width: "47%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
    justifyContent: "center",
  },
  faitCol: {
    width: "17%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
  },
  obsCol: {
    width: "36%",
    justifyContent: "center",
  },
  headerCellCenter: {
    fontSize: 9,
    fontWeight: "bold",
    textAlign: "center",
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  headerCellTight: {
    fontSize: 9,
    fontWeight: "bold",
    textAlign: "center",
    paddingHorizontal: 4,
  },
  faitTopCell: {
    borderBottomWidth: 0.8,
    borderBottomStyle: "solid",
    borderBottomColor: "#000000",
    paddingVertical: 4,
  },
  faitSubRow: {
    flexDirection: "row",
  },
  ouiSubCell: {
    width: "50%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
    paddingVertical: 3,
  },
  nonSubCell: {
    width: "50%",
    paddingVertical: 3,
  },
  tableBodyRow: {
    flexDirection: "row",
  },
  leftBlocksCol: {
    width: "64%",
  },
  obsBodyCol: {
    width: "36%",
  },
  blockRow: {
    flexDirection: "row",
    borderBottomWidth: 0.7,
    borderBottomStyle: "solid",
    borderBottomColor: "#000000",
  },
  blockRowLast: {
    flexDirection: "row",
  },
  blockCriteriaCell: {
    width: "73.4375%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  blockOuiCell: {
    width: "13.28125%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
  },
  blockNonCell: {
    width: "13.28125%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
  },
  blockTitle: {
    fontSize: 9,
    fontWeight: "bold",
    lineHeight: 1.35,
  },
  blockItem: {
    fontSize: 9,
    paddingLeft: 8,
    lineHeight: 1.35,
  },
  signatureBox: {
    flexDirection: "row",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#000000",
    height: 76,
  },
  signatureHalfLeft: {
    width: "50%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
    paddingTop: 6,
    alignItems: "center",
  },
  signatureHalfRight: {
    width: "50%",
    paddingTop: 6,
    alignItems: "center",
  },
  signatureLabel: {
    fontSize: 10,
  },
});
