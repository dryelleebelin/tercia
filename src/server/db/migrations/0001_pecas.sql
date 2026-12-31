-- As 200 peças da série: 50 números de cada cor.
INSERT INTO "pieces" ("dial", "number")
SELECT "dial", "number"
FROM unnest(enum_range(NULL::"public"."dial")) AS "dial"
CROSS JOIN generate_series(1, 50) AS "number"
ORDER BY "dial", "number";
