import json
import sys

# Read the mock database
with open('mock-db.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

# Update the order
if 'orders' in data and len(data['orders']) > 0:
    order = data['orders'][0]
    # Convert from old schema to new schema
    order['pair'] = 'BTC/USDT'
    order['type'] = order.pop('order_type', 'limit')
    order.pop('market_id', None)  # Remove old field
    order['filled'] = 0
    order['status'] = 'pending'
    order['time_in_force'] = 'GTC'

    print(f"Updated order: {json.dumps(order, indent=2)}")

# Write back
with open('mock-db.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2)

print("File updated successfully")