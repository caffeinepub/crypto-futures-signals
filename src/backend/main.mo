import List "mo:core/List";
import Array "mo:core/Array";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import OutCall "http-outcalls/outcall";
import Runtime "mo:core/Runtime";
import Float "mo:core/Float";
import Iter "mo:core/Iter";

actor {
  // Types
  type Direction = {
    #long;
    #short;
  };

  type Timeframe = {
    #min1;
    #min5;
    #min15;
    #hour1;
    #hour4;
    #day1;
  };

  type SignalStatus = {
    #active;
    #closed;
    #cancelled;
  };

  type Signal = {
    symbol : Text;
    direction : Direction;
    entryPrice : Float;
    takeProfit : Float;
    stopLoss : Float;
    confidence : Nat;
    timeframe : Timeframe;
    timestamp : Time.Time;
    indicators : [Text];
    status : SignalStatus;
  };

  type Settings = {
    defaultTimeframe : Timeframe;
    autoRefresh : Bool;
    refreshInterval : Nat;
  };

  type MarketData = {
    fundingRate : Float;
    openInterest : Float;
    lastUpdated : Time.Time;
  };

  // Persistent Data Structures
  let watchlist = List.empty<Text>();
  let signals = List.empty<Signal>();
  var topVolumeCoins : [Text] = [];
  let marketData = Map.empty<Text, MarketData>();
  var settings : Settings = {
    defaultTimeframe = #hour1;
    autoRefresh = true;
    refreshInterval = 5;
  };

  // Shared query wrapper for OutCall.transform
  public shared query func sharedTransform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  // Watchlist Management
  public shared ({ caller }) func addCoin(symbol : Text) : async () {
    if (watchlist.values().any(func(s) { s == symbol })) {
      Runtime.trap("Symbol already in watchlist");
    };
    watchlist.add(symbol);
  };

  public shared ({ caller }) func removeCoin(symbol : Text) : async () {
    let newWatchlist = watchlist.filter(func(s) { s != symbol });
    watchlist.clear();
    watchlist.addAll(newWatchlist.values());
  };

  public query ({ caller }) func getWatchlist() : async [Text] {
    watchlist.toArray();
  };

  // Fetch and Store Top Volume Coins
  public shared ({ caller }) func fetchAndStoreTopCoins() : async [Text] {
    let response = await OutCall.httpGetRequest(
      "https://fapi.binance.com/fapi/v1/ticker/24hr",
      [],
      sharedTransform,
    );
    // TODO: JSON parsing and extraction of top coins to be handled in frontend
    topVolumeCoins;
  };

  public query ({ caller }) func getTopVolumeCoins() : async [Text] {
    topVolumeCoins;
  };

  // Signal Management
  public shared ({ caller }) func addSignal(signal : Signal) : async () {
    signals.add(signal);
    // Keep only last 50 signals
    while (signals.size() > 50) {
      ignore signals.removeLast();
    };
  };

  public query ({ caller }) func getSignals(directionFilter : ?Direction, timeframeFilter : ?Timeframe) : async [Signal] {
    signals.values().toArray().filter(
      func(s) {
        let dirMatch = switch (directionFilter) {
          case (null) { true };
          case (?d) { s.direction == d };
        };
        let tfMatch = switch (timeframeFilter) {
          case (null) { true };
          case (?tf) { s.timeframe == tf };
        };
        dirMatch and tfMatch;
      }
    );
  };

  public query ({ caller }) func getSignalHistory(symbol : Text, timeframe : Timeframe) : async [Signal] {
    signals.values().toArray().filter(
      func(s) {
        s.symbol == symbol and s.timeframe == timeframe
      }
    );
  };

  // Market Data Fetching
  public shared ({ caller }) func getKlines(symbol : Text, interval : Text) : async Text {
    let url = "https://fapi.binance.com/fapi/v1/klines?symbol=" # symbol # "&interval=" # interval # "&limit=100";
    await OutCall.httpGetRequest(url, [], sharedTransform);
    // TODO: JSON parsing and OHLCV conversion to be handled in frontend
  };

  public shared ({ caller }) func getFundingRate(symbol : Text) : async Text {
    let url = "https://fapi.binance.com/fapi/v1/fundingRate?symbol=" # symbol # "&limit=1";
    await OutCall.httpGetRequest(url, [], sharedTransform);
    // TODO: JSON parsing and funding rate extraction to be handled in frontend
  };

  public shared ({ caller }) func getOpenInterest(symbol : Text) : async Text {
    let url = "https://fapi.binance.com/fapi/v1/openInterest?symbol=" # symbol;
    await OutCall.httpGetRequest(url, [], sharedTransform);
    // TODO: JSON parsing and open interest extraction to be handled in frontend
  };

  // Market Data Caching
  public shared ({ caller }) func updateMarketData(symbol : Text, fundingRate : Float, openInterest : Float) : async () {
    marketData.add(symbol, {
      fundingRate;
      openInterest;
      lastUpdated = Time.now();
    });
  };

  public query ({ caller }) func getMarketData(symbol : Text) : async ?MarketData {
    marketData.get(symbol);
  };

  // Settings Management
  public query ({ caller }) func getSettings() : async Settings {
    settings;
  };

  public shared ({ caller }) func updateSettings(defaultTimeframe : Timeframe, autoRefresh : Bool, refreshInterval : Nat) : async () {
    settings := {
      defaultTimeframe;
      autoRefresh;
      refreshInterval;
    };
  };

  // Market Overview
  public query ({ caller }) func getMarketOverview() : async {
    avgFundingRate : Float;
    totalOIChange : Float;
    btcDominanceProxy : Float;
  } {
    var totalFunding : Float = 0.0;
    var totalOI : Float = 0.0;
    var btcOI : Float = 0.0;
    var count : Nat = 0;

    for ((symbol, data) in marketData.entries()) {
      totalFunding += data.fundingRate;
      totalOI += data.openInterest;
      count += 1;

      if (symbol == "BTCUSDT") {
        btcOI := data.openInterest;
      };
    };

    let avgFunding = if (count > 0) { totalFunding / count.toFloat() } else { 0.0 };
    let btcDominance = if (totalOI > 0) { btcOI / totalOI } else { 0.0 };

    {
      avgFundingRate = avgFunding;
      totalOIChange = totalOI;
      btcDominanceProxy = btcDominance;
    };
  };
};
