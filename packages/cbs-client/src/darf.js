import { RF_API_BASE } from "./types.js";
export async function gerarDarfPcont(cnpj14, body, accessToken, fetchFn = fetch) {
    const url = `${RF_API_BASE}/pcont/${cnpj14}`;
    const res = await fetchFn(url, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });
    return (await res.json());
}
export async function gerarDarfRad(cnpj14, body, accessToken, fetchFn = fetch) {
    const url = `${RF_API_BASE}/rad/${cnpj14}`;
    const res = await fetchFn(url, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });
    return (await res.json());
}
