namespace MiniStore.Api.Models;

// Simple data shapes (records) used by the API. They are serialized to JSON
// with camelCase names, e.g. { "id": 1, "name": "Coffee Mug" }.

/// <summary>A product in the catalog.</summary>
public record Product(int Id, string Name, string Description, decimal Price, string ImageUrl);

/// <summary>One line of an order request sent by the browser.</summary>
public record OrderItemRequest(int ProductId, int Quantity);

/// <summary>The body of POST /api/orders. Note: it contains NO prices.</summary>
public record CreateOrderRequest(List<OrderItemRequest>? Items);

/// <summary>One line of a confirmed order (price taken from the server catalog).</summary>
public record OrderLine(int ProductId, string Name, decimal UnitPrice, int Quantity, decimal LineTotal);

/// <summary>A confirmed order. Orders only live in memory.</summary>
public record Order(Guid OrderId, DateTime CreatedAtUtc, List<OrderLine> Lines, decimal Total);

/// <summary>Response of GET /api/version.</summary>
public record VersionInfo(string Version, string Environment);
