import { prisma } from "@/lib/db";

export type LandlordConfiguration = {
  name: string;
  nationality: string;
  maritalStatus: string;
  rg: string;
  cpf: string;
  address: string;
  phone: string;
};

export const emptyLandlordConfiguration: LandlordConfiguration = {
  name: "",
  nationality: "",
  maritalStatus: "",
  rg: "",
  cpf: "",
  address: "",
  phone: "",
};

export async function getLandlordConfiguration(): Promise<LandlordConfiguration | null> {
  const saved = await prisma.contractSettings.findUnique({ where: { id: "default" } });
  if (saved) {
    return {
      name: saved.name,
      nationality: saved.nationality,
      maritalStatus: saved.maritalStatus,
      rg: saved.rg,
      cpf: saved.cpf,
      address: saved.address,
      phone: saved.phone,
    };
  }

  const values = {
    name: process.env.LANDLORD_NAME?.trim() || "",
    nationality: process.env.LANDLORD_NATIONALITY?.trim() || "brasileiro",
    maritalStatus: process.env.LANDLORD_MARITAL_STATUS?.trim() || "casado",
    rg: process.env.LANDLORD_RG?.trim() || "",
    cpf: process.env.LANDLORD_CPF?.trim() || "",
    address: process.env.LANDLORD_ADDRESS?.trim() || "",
    phone: process.env.LANDLORD_PHONE?.trim() || "",
  };

  return Object.values(values).every(Boolean) ? values : null;
}
