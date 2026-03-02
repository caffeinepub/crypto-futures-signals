import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface Signal {
    status: SignalStatus;
    direction: Direction;
    timeframe: Timeframe;
    takeProfit: number;
    stopLoss: number;
    indicators: Array<string>;
    timestamp: Time;
    entryPrice: number;
    confidence: bigint;
    symbol: string;
}
export interface Settings {
    refreshInterval: bigint;
    autoRefresh: boolean;
    defaultTimeframe: Timeframe;
}
export interface MarketData {
    lastUpdated: Time;
    openInterest: number;
    fundingRate: number;
}
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export type Time = bigint;
export interface TransformationInput {
    context: Uint8Array;
    response: http_request_result;
}
export interface http_header {
    value: string;
    name: string;
}
export interface http_request_result {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export enum Direction {
    long_ = "long",
    short_ = "short"
}
export enum SignalStatus {
    closed = "closed",
    active = "active",
    cancelled = "cancelled"
}
export enum Timeframe {
    min15 = "min15",
    hour1 = "hour1",
    hour4 = "hour4",
    day1 = "day1",
    min1 = "min1",
    min5 = "min5"
}
export interface backendInterface {
    addCoin(symbol: string): Promise<void>;
    addSignal(signal: Signal): Promise<void>;
    fetchAndStoreTopCoins(): Promise<Array<string>>;
    getFundingRate(symbol: string): Promise<string>;
    getKlines(symbol: string, interval: string): Promise<string>;
    getMarketData(symbol: string): Promise<MarketData | null>;
    getMarketOverview(): Promise<{
        avgFundingRate: number;
        btcDominanceProxy: number;
        totalOIChange: number;
    }>;
    getOpenInterest(symbol: string): Promise<string>;
    getSettings(): Promise<Settings>;
    getSignalHistory(symbol: string, timeframe: Timeframe): Promise<Array<Signal>>;
    getSignals(directionFilter: Direction | null, timeframeFilter: Timeframe | null): Promise<Array<Signal>>;
    getTopVolumeCoins(): Promise<Array<string>>;
    getWatchlist(): Promise<Array<string>>;
    removeCoin(symbol: string): Promise<void>;
    sharedTransform(input: TransformationInput): Promise<TransformationOutput>;
    updateMarketData(symbol: string, fundingRate: number, openInterest: number): Promise<void>;
    updateSettings(defaultTimeframe: Timeframe, autoRefresh: boolean, refreshInterval: bigint): Promise<void>;
}
