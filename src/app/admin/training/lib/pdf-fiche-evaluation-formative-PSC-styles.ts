import { StyleSheet } from "@react-pdf/renderer";
import { PSC_EVALUATION_SECTIONS } from "@/lib/training/practice-grids";

export type FicheEvaluationTableBlock = {
  id: string;
  title: string;
  items?: string[];
};

export const FICHE_EVALUATION_BLOCKS: readonly FicheEvaluationTableBlock[] =
  PSC_EVALUATION_SECTIONS.map((section) => ({
    id: section.id,
    title: section.title,
    ...(section.items.length > 0
      ? { items: section.items.map((item) => item.label) }
      : {}),
  }));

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
    flexDirection: "column",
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
    width: "47%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  blockOuiCell: {
    width: "8.5%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },
  blockNonCell: {
    width: "8.5%",
    borderRightWidth: 0.8,
    borderRightStyle: "solid",
    borderRightColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },
  blockObsCell: {
    width: "36%",
    paddingHorizontal: 5,
    paddingVertical: 4,
    justifyContent: "center",
  },
  blockMarkText: {
    fontSize: 10,
    fontWeight: "bold",
  },
  blockObsText: {
    fontSize: 8.5,
    lineHeight: 1.3,
  },
  globalObsRow: {
    borderTopWidth: 0.8,
    borderTopStyle: "solid",
    borderTopColor: "#000000",
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  globalObsTitle: {
    fontSize: 8.5,
    fontWeight: "bold",
    marginBottom: 2,
  },
  globalObsText: {
    fontSize: 8.5,
    lineHeight: 1.3,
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
