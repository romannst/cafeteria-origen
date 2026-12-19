import { GraphQLError } from "graphql";

export function exigirEntornoTest(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new GraphQLError("Operación habilitada solo en entorno de test", {
      extensions: { code: "FORBIDDEN" },
    });
  }
}
