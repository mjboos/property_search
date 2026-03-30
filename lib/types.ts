export interface Property {
  id: string;
  url: string;
  price: number;
  bedrooms: number;
  area: string;
  source: string;
  notes: string;
  date_added: string;
  partner_vote: "pending" | "yes" | "no" | "maybe";
  partner_comment: string;
  status: "" | "contacted" | "viewing" | "applied" | "rejected";
}
