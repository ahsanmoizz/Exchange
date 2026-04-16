#!/usr/bin/env python3
import json
import sys

def fix_orders():
    with open('mock-db.json', 'r') as f:
        data = json.load(f)

    # Fix orders
    if 'orders' in data:
        for order in data['orders']:
            if 'market_id' in order:
                # Convert market_id to pair based on market mapping
                market_id = order['market_id']
                pair = "DLY/USDT"  # Default
                if market_id == 1:
                    pair = "BTC/USDT"
                elif market_id == 2:
                    pair = "ETH/USDT"
                order['pair'] = pair
                del order['market_id']

            if 'order_type' in order:
                order['type'] = order['order_type']
                del order['order_type']

            # Add missing fields
            if 'filled' not in order:
                order['filled'] = 0
            if 'status' not in order:
                order['status'] = 'open'
            if 'time_in_force' not in order:
                order['time_in_force'] = 'GTC'
            if 'post_only' not in order:
                order['post_only'] = False
            if 'reduce_only' not in order:
                order['reduce_only'] = False

    # Fix trades
    if 'trades' in data:
        for trade in data['trades']:
            if 'market_id' in trade:
                market_id = trade['market_id']
                pair = "DLY/USDT"  # Default
                if market_id == 1:
                    pair = "BTC/USDT"
                elif market_id == 2:
                    pair = "ETH/USDT"
                trade['pair'] = pair
                del trade['market_id']

    # Fix price_history
    if 'price_history' in data:
        for price in data['price_history']:
            if 'market_id' in price:
                market_id = price['market_id']
                pair = "DLY/USDT"  # Default
                if market_id == 1:
                    pair = "BTC/USDT"
                elif market_id == 2:
                    pair = "ETH/USDT"
                price['pair'] = pair
                del price['market_id']

    with open('mock-db.json', 'w') as f:
        json.dump(data, f, indent=2)

    print("Fixed orders, trades, and price_history in mock-db.json")

if __name__ == '__main__':
    fix_orders()